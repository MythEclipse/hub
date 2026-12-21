use std::collections::{BTreeMap, BTreeSet, HashMap, HashSet};
use std::fs;
use std::time::Duration;

use async_trait::async_trait;
use chrono::{Local, NaiveDateTime, TimeZone};
use regex::Regex;
use serde_json::Value;
use tokio::process::Command;

use super::model::{Schedule, Service, ServiceKind};
use super::ports::SystemdInspector;

/// Where systemd keeps units an operator installed by hand.
const ADMIN_UNIT_DIR: &str = "/etc/systemd/system";
/// Ports whose value lives in Bitwarden and is injected by `bws-exec` at exec
/// time, so no unit file states it. `unit=port`, one per line.
const PORT_OVERRIDE_FILE: &str = "/etc/hub/unit-ports.conf";
/// Caddy's admin API: the live source of truth for hostname -> upstream port.
const CADDY_ROUTES_URL: &str = "http://127.0.0.1:2019/config/apps/http/servers/srv0/routes/";

const COMMAND_TIMEOUT: Duration = Duration::from_secs(2);
const CADDY_TIMEOUT: Duration = Duration::from_secs(3);

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct UnitDirent {
    pub name: String,
    pub is_file: bool,
    pub is_symlink: bool,
}

/// Unit names of everything an operator installed under `/etc/systemd/system`.
///
/// Symlinks are excluded (masks and vendor aliases), and template units
/// (`foo@.service`) are excluded because they have no instance and
/// `systemctl show` rejects the name.
pub fn unit_names_from(entries: &[UnitDirent]) -> Vec<String> {
    let mut names: Vec<String> = entries
        .iter()
        .filter(|entry| entry.is_file && !entry.is_symlink)
        .filter_map(|entry| entry.name.strip_suffix(".service").map(str::to_owned))
        .filter(|name| !name.contains('@'))
        .collect();
    names.sort();
    names
}

pub fn discover_units() -> Vec<String> {
    let Ok(entries) = fs::read_dir(ADMIN_UNIT_DIR) else {
        return Vec::new();
    };

    let dirents: Vec<UnitDirent> = entries
        .filter_map(Result::ok)
        .filter_map(|entry| {
            let name = entry.file_name().to_string_lossy().into_owned();
            let file_type = entry.file_type().ok()?;
            Some(UnitDirent {
                name,
                is_file: file_type.is_file(),
                is_symlink: file_type.is_symlink(),
            })
        })
        .collect();

    unit_names_from(&dirents)
}

/// Absolute paths a unit actually executes, in argv order.
///
/// Filters argv down to what the kernel must have on disk: the program and any
/// script handed to an interpreter. Extensionless paths (working directories,
/// data files) and `KEY=value` pairs are excluded.
pub fn exec_entry_point(show_output: &str) -> Vec<String> {
    let argv_re = Regex::new(r"(?s)argv\[\]=(.*?)(?:;|\n|$)").expect("valid argv regex");
    let token_re = Regex::new(r#"(?:[^\s;,]|"[^"]*")+"#).expect("valid token regex");
    let assignment_re = Regex::new(r"^[^=]+=").expect("valid assignment regex");
    let flag_re = Regex::new(r"^--?[^\s=]+$").expect("valid flag regex");

    let argv = argv_re
        .captures(show_output)
        .and_then(|caps| caps.get(1))
        .map(|m| m.as_str())
        .unwrap_or("");

    let tokens: Vec<String> = token_re
        .find_iter(argv)
        .map(|m| m.as_str().trim_matches('"').to_owned())
        .collect();

    let mut paths = Vec::new();
    for (index, token) in tokens.iter().enumerate() {
        if !token.starts_with('/') {
            continue;
        }
        if assignment_re.is_match(token) {
            continue;
        }
        if index > 0 && flag_re.is_match(&tokens[index - 1]) {
            continue;
        }
        paths.push(token.clone());
    }

    paths
}

/// Ports a unit declares it listens on, ascending.
///
/// Reads `Environment=PORT=`, prefixed `*_PORT=`, a `PORT=` injected into argv
/// by `bws-exec`, and `--port` / `--listen-address` flags. Anchored to token
/// boundaries so a port inside a URL is not mistaken for this service's own
/// listener.
pub fn declared_listen_ports(show_output: &str) -> Vec<u16> {
    let env_port_re = Regex::new(r"(?:^|[\s;=])[A-Za-z0-9_]*PORT=(\d+)").expect("valid env port regex");
    let flag_re =
        Regex::new(r"--[\w.-]*(?:port|listen-address)(?:=|\s+)(\S*?)(\d{2,5})(?:\s|$|;)").expect("valid flag regex");

    let mut ports = BTreeSet::new();

    for caps in env_port_re.captures_iter(show_output) {
        if let Some(port) = caps.get(1).and_then(|m| m.as_str().parse::<u16>().ok()) {
            ports.insert(port);
        }
    }

    for caps in flag_re.captures_iter(show_output) {
        if let Some(port) = caps.get(2).and_then(|m| m.as_str().parse::<u16>().ok()) {
            ports.insert(port);
        }
    }

    ports.into_iter().filter(|port| (1024..=65535).contains(port)).collect()
}

/// Epoch milliseconds for a timestamp systemd printed, or null.
///
/// systemd formats these as `Sun 2026-10-11 04:09:09 WIB`: the weekday and zone
/// abbreviation are decoration, the date and clock time are the fact. Anything
/// unrecognised yields `None` rather than an invented epoch.
pub fn stamp_to_epoch(stamp: &str) -> Option<i64> {
    let weekday_re = Regex::new(r"^[A-Za-z]{3}\s+").expect("valid weekday regex");
    let zone_re = Regex::new(r"\s+[A-Z]{2,5}$").expect("valid zone regex");

    let without_weekday = weekday_re.replace(stamp.trim(), "");
    let cleaned = zone_re.replace(&without_weekday, "");
    let naive = NaiveDateTime::parse_from_str(cleaned.trim(), "%Y-%m-%d %H:%M:%S").ok()?;

    Local
        .from_local_datetime(&naive)
        .earliest()
        .map(|datetime| datetime.timestamp_millis())
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct UnitOutcome {
    pub kind: ServiceKind,
    pub result: String,
}

/// What kind of unit this is, and how its last run ended.
///
/// `ActiveState` alone cannot tell a finished oneshot from a dead daemon.
/// An unreadable `Type` fails closed to `running`.
pub fn unit_outcome(block: &str) -> UnitOutcome {
    let type_re = Regex::new(r"(?m)^Type=(\S+)").expect("valid type regex");
    let result_re = Regex::new(r"(?m)^Result=(\S+)").expect("valid result regex");

    let unit_type = type_re.captures(block).and_then(|caps| caps.get(1)).map(|m| m.as_str());

    let result = result_re
        .captures(block)
        .and_then(|caps| caps.get(1))
        .map(|m| m.as_str().to_owned())
        .unwrap_or_else(|| "unknown".to_owned());

    UnitOutcome {
        kind: if unit_type == Some("oneshot") {
            ServiceKind::Oneshot
        } else {
            ServiceKind::Running
        },
        result,
    }
}

/// When this unit will run again, as systemd's timer for it reports.
///
/// Only oneshot, inactive, successful units with a timer get a schedule.
pub fn scheduling_of(block: &str, timer_block: Option<&str>, outcome: Option<UnitOutcome>) -> Option<Schedule> {
    let timer_block = timer_block?;
    let outcome = outcome.unwrap_or_else(|| unit_outcome(block));

    if outcome.kind != ServiceKind::Oneshot {
        return None;
    }

    let active_re = Regex::new(r"(?m)^ActiveState=(\S+)").expect("valid active regex");
    if active_re
        .captures(block)
        .and_then(|caps| caps.get(1))
        .map(|m| m.as_str())
        != Some("inactive")
    {
        return None;
    }

    if outcome.result != "success" {
        return None;
    }

    let last_re = Regex::new(r"(?m)^LastTriggerUSec=(.+)$").expect("valid last trigger regex");
    let next_re = Regex::new(r"(?m)^NextElapseUSecRealtime=(.+)$").expect("valid next elapse regex");

    let last_run = last_re
        .captures(timer_block)
        .and_then(|caps| caps.get(1))
        .and_then(|m| stamp_to_epoch(m.as_str().trim()))?;

    let next_run = next_re
        .captures(timer_block)
        .and_then(|caps| caps.get(1))
        .and_then(|m| stamp_to_epoch(m.as_str().trim()));

    Some(Schedule { last_run, next_run })
}

/// Ports currently in LISTEN state, ascending.
pub fn listening_ports(ss_output: &str) -> Vec<u16> {
    let listen_re = Regex::new(r"\bLISTEN\b").expect("valid listen regex");
    let port_re = Regex::new(r"(\d{1,3}(?:\.\d{1,3}){3}|\*|\[[\da-f:]+\]):(\d+)\s").expect("valid port regex");

    let mut ports = BTreeSet::new();
    for line in ss_output.lines() {
        if !listen_re.is_match(line) {
            continue;
        }
        if let Some(caps) = port_re.captures(line)
            && let Some(port) = caps.get(2).and_then(|m| m.as_str().parse::<u16>().ok())
        {
            ports.insert(port);
        }
    }

    ports.into_iter().collect()
}

/// True when a unit's program is genuinely gone from disk.
///
/// The ENOENT/EACCES split matters: a missing file and an unreadable root-owned
/// file both fail a plain existence check, but only ENOENT means uninstalled.
pub fn is_uninstalled(paths: &[String]) -> bool {
    paths.iter().any(|path| match fs::metadata(path) {
        Ok(_) => false,
        Err(error) => error.raw_os_error() == Some(2),
    })
}

async fn run_command(program: &str, args: &[String], timeout: Duration) -> Option<String> {
    let mut command = Command::new(program);
    command.args(args).kill_on_drop(true);

    match tokio::time::timeout(timeout, command.output()).await {
        Ok(Ok(output)) => Some(String::from_utf8_lossy(&output.stdout).into_owned()),
        _ => None,
    }
}

/// Systemd state for every unit in one call, as blank-line-separated blocks.
///
/// A non-zero exit is not "no data": `systemctl show` still writes a full block
/// for every unit it understood. The partial answer is kept and only a total
/// failure yields an empty string.
async fn show_units(units: &[String]) -> String {
    if units.is_empty() {
        return String::new();
    }

    let mut args = vec!["show".to_owned()];
    for unit in units {
        args.push(format!("{unit}.service"));
    }
    for unit in units {
        args.push(format!("{unit}.timer"));
    }
    for property in [
        "Id",
        "ActiveState",
        "LoadState",
        "Type",
        "Result",
        "ExecStart",
        "Environment",
        "LastTriggerUSec",
        "NextElapseUSecRealtime",
    ] {
        args.push("-p".to_owned());
        args.push(property.to_owned());
    }
    args.push("--no-pager".to_owned());

    run_command("systemctl", &args, COMMAND_TIMEOUT)
        .await
        .unwrap_or_default()
}

async fn published_hostnames_by_port() -> BTreeMap<u16, Vec<String>> {
    let client = reqwest::Client::builder()
        .timeout(CADDY_TIMEOUT)
        .build()
        .unwrap_or_else(|_| reqwest::Client::new());

    let Ok(response) = client.get(CADDY_ROUTES_URL).send().await else {
        return BTreeMap::new();
    };
    let Ok(routes) = response.json::<Value>().await else {
        return BTreeMap::new();
    };
    let Some(routes) = routes.as_array() else {
        return BTreeMap::new();
    };

    let mut by_port: BTreeMap<u16, BTreeSet<String>> = BTreeMap::new();

    for route in routes {
        let mut hosts = HashSet::new();
        let mut ports = HashSet::new();
        collect_route(route, &mut hosts, &mut ports);

        for port in ports {
            let known = by_port.entry(port).or_default();
            for host in &hosts {
                known.insert(host.clone());
            }
        }
    }

    by_port
        .into_iter()
        .map(|(port, hosts)| (port, hosts.into_iter().collect()))
        .collect()
}

fn collect_route(route: &Value, hosts: &mut HashSet<String>, ports: &mut HashSet<u16>) {
    if let Some(matches) = route.get("match").and_then(|value| value.as_array()) {
        for matcher in matches {
            if let Some(host_list) = matcher.get("host").and_then(|value| value.as_array()) {
                for host in host_list {
                    if let Some(host) = host.as_str() {
                        hosts.insert(host.to_owned());
                    }
                }
            }
        }
    }

    let Some(handles) = route.get("handle").and_then(|value| value.as_array()) else {
        return;
    };

    for handle in handles {
        match handle.get("handler").and_then(|value| value.as_str()) {
            Some("subroute") => {
                if let Some(routes) = handle.get("routes").and_then(|value| value.as_array()) {
                    for nested in routes {
                        collect_route(nested, hosts, ports);
                    }
                }
            }
            Some("reverse_proxy") => {
                if let Some(upstreams) = handle.get("upstreams").and_then(|value| value.as_array()) {
                    for upstream in upstreams {
                        if let Some(dial) = upstream.get("dial").and_then(|value| value.as_str())
                            && let Some(port) = dial.rsplit(':').next().and_then(|port| port.parse::<u16>().ok())
                        {
                            ports.insert(port);
                        }
                    }
                }
            }
            _ => {}
        }
    }
}

/// Operator-declared ports for units whose port is secret-injected.
///
/// Parsed as `unit=port`, ignoring blanks, comments and malformed lines; a typo
/// costs one unit its link, never the whole dashboard. Later lines win.
pub fn parse_port_overrides(contents: &str) -> HashMap<String, u16> {
    let line_re = Regex::new(r"^\s*([\w.+@-]+)\s*=\s*(\d{2,5})\s*$").expect("valid override regex");

    let mut overrides = HashMap::new();
    for line in contents.lines() {
        let Some(caps) = line_re.captures(line) else {
            continue;
        };
        let Some(name) = caps.get(1).map(|m| m.as_str().to_owned()) else {
            continue;
        };
        let Some(port) = caps.get(2).and_then(|m| m.as_str().parse::<u16>().ok()) else {
            continue;
        };
        if (1024..=65535).contains(&port) {
            overrides.insert(name, port);
        }
    }
    overrides
}

fn live_hostnames(by_port: &BTreeMap<u16, Vec<String>>, ports: &[u16]) -> Vec<String> {
    let mut hosts = BTreeSet::new();
    for port in ports {
        if let Some(names) = by_port.get(port) {
            for name in names {
                hosts.insert(name.clone());
            }
        }
    }
    hosts.into_iter().collect()
}

/// The `systemctl show` block for one unit, or `None` when absent.
fn block_for<'a>(show: &'a str, id: &str) -> Option<&'a str> {
    let prefix = format!("Id={id}\n");
    show.split("\n\n")
        .find(|candidate| candidate.starts_with(&prefix) || *candidate == format!("Id={id}"))
}

async fn live_listen_ports() -> HashSet<u16> {
    let args = vec!["-ltnH".to_owned()];
    run_command("ss", &args, COMMAND_TIMEOUT)
        .await
        .map(|output| listening_ports(&output).into_iter().collect())
        .unwrap_or_default()
}

fn read_port_overrides() -> HashMap<String, u16> {
    fs::read_to_string(PORT_OVERRIDE_FILE)
        .map(|contents| parse_port_overrides(&contents))
        .unwrap_or_default()
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct DiscoveredService {
    pub name: String,
    pub state: String,
    pub kind: ServiceKind,
    pub result: String,
    pub installed: bool,
    pub ports: Vec<u16>,
    pub hosts: Vec<String>,
    pub schedule: Option<Schedule>,
}

/// Every installed unit on the host, with its state and published hostnames.
///
/// A unit whose ExecStart program has been deleted is dropped, not reported as
/// inactive: only the missing program distinguishes it from a stopped service.
pub async fn discover_services() -> Vec<DiscoveredService> {
    let units = discover_units();
    let (show, hostnames, listening, overrides) = tokio::join!(
        show_units(&units),
        published_hostnames_by_port(),
        live_listen_ports(),
        async { read_port_overrides() },
    );

    let active_re = Regex::new(r"(?m)^ActiveState=(\w+)").expect("valid active regex");
    let not_found_re = Regex::new(r"(?m)^LoadState=not-found$").expect("valid load regex");

    let mut services = Vec::new();

    for name in units {
        let Some(block) = block_for(&show, &format!("{name}.service")) else {
            continue;
        };
        if not_found_re.is_match(block) {
            continue;
        }
        if is_uninstalled(&exec_entry_point(block)) {
            continue;
        }

        let state = active_re
            .captures(block)
            .and_then(|caps| caps.get(1))
            .map(|m| m.as_str())
            .unwrap_or("unknown");
        let state = if state == "active" { "running" } else { state };
        let outcome = unit_outcome(block);
        let mut ports = declared_listen_ports(block);
        if let Some(override_port) = overrides.get(&name)
            && !ports.contains(override_port)
        {
            ports.push(*override_port);
        }

        let live_ports: Vec<u16> = ports.iter().copied().filter(|port| listening.contains(port)).collect();
        let timer_block = block_for(&show, &format!("{name}.timer"));
        let schedule = scheduling_of(block, timer_block, Some(outcome.clone()));

        services.push(DiscoveredService {
            name,
            state: state.to_owned(),
            kind: outcome.kind,
            result: outcome.result,
            installed: true,
            ports,
            hosts: live_hostnames(&hostnames, &live_ports),
            schedule,
        });
    }

    services
}

pub struct SystemdInspectorImpl;

#[async_trait]
impl SystemdInspector for SystemdInspectorImpl {
    async fn list_services(&self) -> Vec<Service> {
        discover_services()
            .await
            .into_iter()
            .map(|service| Service {
                name: service.name,
                state: service.state,
                kind: service.kind,
                result: service.result,
                schedule: service.schedule,
                has_web: !service.hosts.is_empty(),
                hosts: service.hosts,
            })
            .collect()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn dirent(name: &str, is_file: bool, is_symlink: bool) -> UnitDirent {
        UnitDirent {
            name: name.to_owned(),
            is_file,
            is_symlink,
        }
    }

    #[test]
    fn unit_names_keep_regular_service_files_and_drop_templates_and_symlinks() {
        let entries = [
            dirent("caddy.service", true, false),
            dirent("hub@.service", true, false),
            dirent("vendor.service", true, true),
            dirent("notes.txt", true, false),
            dirent("directory.service", false, false),
        ];

        assert_eq!(unit_names_from(&entries), vec!["caddy"]);
    }

    #[test]
    fn exec_entry_point_reads_program_and_script_in_argv_order() {
        let show = [
            "Id=hub.service",
            "ExecStart={ path=/usr/local/bin/bws-exec ; argv[]=/usr/local/bin/bws-exec hub /usr/bin/node apps/api/dist/main.js ; ignore_errors=no ; start_time=[n/a] }",
        ]
        .join("\n");

        assert_eq!(
            exec_entry_point(&show),
            vec!["/usr/local/bin/bws-exec", "/usr/bin/node"]
        );
    }

    #[test]
    fn exec_entry_point_ignores_assignments_and_extensionless_data_paths() {
        let show = "ExecStart={ path=/usr/lib/postgresql/18/bin/postgres ; argv[]=/usr/lib/postgresql/18/bin/postgres -D /var/lib/postgresql/data -c config_file=/etc/postgresql/18/main/postgresql.conf }";
        assert_eq!(exec_entry_point(show), vec!["/usr/lib/postgresql/18/bin/postgres"]);

        let show = "ExecStart={ path=/usr/local/bin/bws-exec ; argv[]=/usr/local/bin/bws-exec pr-agent env PR_AGENT_KEY_PATH=/var/lib/pr-agent-server/private-key.pem /opt/pr-agent-worker/run-worker.sh }";
        assert_eq!(
            exec_entry_point(show),
            vec!["/usr/local/bin/bws-exec", "/opt/pr-agent-worker/run-worker.sh"]
        );
    }

    #[test]
    fn exec_entry_point_returns_nothing_without_exec_start() {
        assert!(exec_entry_point("Id=x.service\nLoadState=loaded\n").is_empty());
        assert!(exec_entry_point("ExecStart={ path= ; argv[]= ; }").is_empty());
    }

    #[test]
    fn declared_ports_read_environment_prefixed_and_injected_values() {
        assert_eq!(
            declared_listen_ports("Environment=NODE_ENV=production PORT=4003"),
            vec![4003]
        );
        assert_eq!(
            declared_listen_ports("Environment=GMW_FRONTEND_PORT=4017\nEnvironment=MCP_PORT=4021"),
            vec![4017, 4021]
        );
        assert_eq!(
            declared_listen_ports(
                "ExecStart={ path=/usr/local/bin/bws-exec ; argv[]=/usr/local/bin/bws-exec pr-agent env PORT=4023 /opt/node/bin/node server.js }"
            ),
            vec![4023]
        );
    }

    #[test]
    fn declared_ports_read_port_and_listen_address_flags() {
        assert_eq!(
            declared_listen_ports(
                "ExecStart={ argv[]=/home/code/opt/hindsight/.venv/bin/hindsight-api --host 127.0.0.1 --port 8890 --reload }"
            ),
            vec![8890]
        );
        assert_eq!(
            declared_listen_ports(
                "ExecStart={ argv[]=/usr/local/bin/node-exporter --web.listen-address=127.0.0.1:9100 }"
            ),
            vec![9100]
        );
    }

    #[test]
    fn declared_ports_ignore_ports_inside_urls_and_out_of_range_values() {
        assert!(declared_listen_ports("Environment=OTEL_EXPORTER_OTLP_ENDPOINT=http://127.0.0.1:4317").is_empty());
        assert!(declared_listen_ports("Environment=PORT=80\nEnvironment=ALT_PORT=99999").is_empty());
        assert_eq!(
            declared_listen_ports("Environment=PORT=4003\nEnvironment=APP_PORT=4003"),
            vec![4003]
        );
    }

    #[test]
    fn listening_ports_reads_only_listen_rows_sorted() {
        let ss = [
            "LISTEN 0      511          0.0.0.0:4091      0.0.0.0:*",
            "LISTEN 0      511              *:4003          *:*",
            "LISTEN 0      128        127.0.0.1:4001      0.0.0.0:*",
            "LISTEN 0      128        127.0.0.1:15723     0.0.0.0:*",
        ]
        .join("\n");
        assert_eq!(listening_ports(&ss), vec![4001, 4003, 4091, 15723]);

        let ss = [
            "LISTEN 0      511          0.0.0.0:4003      0.0.0.0:*",
            "ESTAB  0      0      10.0.0.2:4003   10.0.0.9:51822",
            "State  Recv-Q Send-Q Local Address:Port Peer Address:Port",
        ]
        .join("\n");
        assert_eq!(listening_ports(&ss), vec![4003]);
        assert!(listening_ports("").is_empty());
        assert!(listening_ports("garbage\n").is_empty());
    }

    #[test]
    fn unit_outcome_recognises_oneshot_and_result() {
        let outcome = unit_outcome("Id=a.service\nType=oneshot\nResult=success\nActiveState=inactive\n");
        assert_eq!(outcome.kind, ServiceKind::Oneshot);
        assert_eq!(outcome.result, "success");

        let outcome = unit_outcome("Id=a.service\nType=simple\nResult=exit-code\n");
        assert_eq!(outcome.kind, ServiceKind::Running);
        assert_eq!(outcome.result, "exit-code");

        let outcome = unit_outcome("Id=a.service\n");
        assert_eq!(outcome.kind, ServiceKind::Running);
        assert_eq!(outcome.result, "unknown");
    }

    #[test]
    fn stamp_to_epoch_preserves_clock_time_and_rejects_garbage() {
        let stamp = stamp_to_epoch("Sun 2026-10-11 04:09:09 WIB").expect("valid stamp");
        let local = Local.timestamp_millis_opt(stamp).unwrap();
        assert_eq!(chrono::Timelike::hour(&local), 4);

        for bad in ["", "n/a", "Sun 2026-13-45 99:99:99 WIB", "garbage"] {
            assert!(stamp_to_epoch(bad).is_none(), "invented an epoch for {bad:?}");
        }

        let a = stamp_to_epoch("Sun 2026-10-11 04:09:09 WIB").unwrap();
        let b = stamp_to_epoch("Mon 2026-10-12 04:02:50 WIB").unwrap();
        assert!(b > a);
    }

    #[test]
    fn scheduling_only_publishes_for_successful_inactive_oneshot_with_timer() {
        let timer = "LastTriggerUSec=Sun 2026-10-11 04:09:09 WIB\nNextElapseUSecRealtime=Mon 2026-10-12 04:02:50 WIB\n";
        let block = "Id=a.service\nType=oneshot\nResult=success\nActiveState=inactive\n";

        assert!(scheduling_of(block, None, None).is_none());

        let failed = "Id=a.service\nType=oneshot\nResult=exit-code\nActiveState=inactive\n";
        assert!(scheduling_of(failed, Some(timer), None).is_none());

        let schedule = scheduling_of(block, Some(timer), None).expect("schedule");
        assert!(schedule.next_run.is_some_and(|next| next > schedule.last_run));

        let monotonic = "LastTriggerUSec=Sun 2026-10-11 18:04:02 WIB\n";
        let schedule = scheduling_of(block, Some(monotonic), None).expect("schedule");
        assert!(schedule.next_run.is_none());

        let daemon = "Id=a.service\nType=simple\nResult=success\nActiveState=inactive\n";
        assert!(scheduling_of(daemon, Some(timer), None).is_none());

        let running = "Id=a.service\nType=oneshot\nResult=success\nActiveState=active\n";
        assert!(scheduling_of(running, Some(timer), None).is_none());
    }

    #[test]
    fn uninstalled_reads_only_enoent_as_deletion() {
        assert!(is_uninstalled(&["/opt/definitely-absent-hub-test".to_owned()]));
        let current = std::env::current_exe().unwrap().to_string_lossy().into_owned();
        assert!(!is_uninstalled(std::slice::from_ref(&current)));
        assert!(is_uninstalled(&[current.clone(), "/opt/gone/bin/app".to_owned()]));
        assert!(!is_uninstalled(&[]));

        let not_a_directory = format!("{current}/inside-a-file");
        assert!(!is_uninstalled(&[not_a_directory]));
    }

    #[test]
    fn parse_port_overrides_ignores_comments_and_malformed_lines() {
        let parsed = parse_port_overrides(
            [
                "# bws-exec units; port injected from the secret store",
                "",
                "   ",
                "9router=4014",
                "broken-line",
                "scraper=not-a-port",
                "teleuploader=",
                "#teleuploader=4000",
            ]
            .join("\n")
            .as_str(),
        );
        assert_eq!(parsed.get("9router"), Some(&4014));
        assert_eq!(parsed.len(), 1);
    }

    #[test]
    fn caddy_route_recursion_collects_nested_hosts_and_upstream_ports() {
        let route = serde_json::json!({
            "match": [{ "host": ["hub.asepharyana.my.id"] }],
            "handle": [{
                "handler": "subroute",
                "routes": [{
                    "handle": [{
                        "handler": "reverse_proxy",
                        "upstreams": [{ "dial": "127.0.0.1:4003" }]
                    }]
                }]
            }]
        });

        let mut hosts = HashSet::new();
        let mut ports = HashSet::new();
        collect_route(&route, &mut hosts, &mut ports);

        assert!(hosts.contains("hub.asepharyana.my.id"));
        assert!(ports.contains(&4003));
    }

    #[test]
    fn live_hostnames_only_join_ports_that_are_actually_listening() {
        let by_port = BTreeMap::from([
            (4003, vec!["hub.asepharyana.my.id".to_owned()]),
            (4014, vec!["ai.asepharyana.my.id".to_owned()]),
        ]);

        assert_eq!(live_hostnames(&by_port, &[4003]), vec!["hub.asepharyana.my.id"]);
        assert!(live_hostnames(&by_port, &[9999]).is_empty());
        assert!(live_hostnames(&by_port, &[]).is_empty());
    }

    #[test]
    fn parse_port_overrides_rejects_out_of_range_and_lets_later_lines_win() {
        assert!(parse_port_overrides("a=80\nb=99999\nc=70000\n").is_empty());
        assert_eq!(
            parse_port_overrides("mcpedia.worker=4020\n").get("mcpedia.worker"),
            Some(&4020)
        );
        assert_eq!(parse_port_overrides("a=4000\na=4001\n").get("a"), Some(&4001));
        assert!(parse_port_overrides("").is_empty());
    }
}
