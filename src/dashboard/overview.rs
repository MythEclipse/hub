use std::sync::Arc;
use std::time::{Duration, Instant};

use tokio::sync::Mutex;

use super::model::{Capacity, DashboardLink, DashboardOverview, NodeResources, PublicAccess, Service};
use super::ports::{LlmTelemetryReader, PrometheusClient, SystemdInspector};

/// Every browser tab polls every 15s, and one overview costs 45 systemctl
/// lookups + 8 PromQL queries. A short memo collapses concurrent tabs into a
/// single upstream round-trip; it is far shorter than the poll interval, so no
/// tab can outrun it.
const OVERVIEW_TTL: Duration = Duration::from_secs(5);

const CPU_QUERY: &str = r#"100 - (avg by(instance)(rate(node_cpu_seconds_total{mode="idle"}[1m])) * 100)"#;
const RAM_QUERY: &str = r#"(1 - node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes) * 100"#;
const DISK_QUERY: &str = r#"(1 - node_filesystem_avail_bytes{mountpoint="/",fstype!="tmpfs"} / node_filesystem_size_bytes{mountpoint="/",fstype!="tmpfs"}) * 100"#;
const CPU_CORES_QUERY: &str = r#"count(count by(cpu) (node_cpu_seconds_total))"#;
const DISK_TOTAL_QUERY: &str = r#"node_filesystem_size_bytes{mountpoint="/",fstype!="tmpfs"}"#;
const DISK_AVAIL_QUERY: &str = r#"node_filesystem_avail_bytes{mountpoint="/",fstype!="tmpfs"}"#;
const RAM_TOTAL_QUERY: &str = "node_memory_MemTotal_bytes";
const RAM_AVAIL_QUERY: &str = "node_memory_MemAvailable_bytes";

struct CacheState {
    cached: Option<(Instant, DashboardOverview)>,
}

/// Assembles the whole dashboard payload.
///
/// Every Prometheus call runs concurrently; a failing scraper yields null/[]
/// and the UI falls back to its "no data" rendering rather than erroring.
pub struct OverviewService {
    systemd: Arc<dyn SystemdInspector>,
    prometheus: Arc<dyn PrometheusClient>,
    llm: Arc<dyn LlmTelemetryReader>,
    static_links: Vec<DashboardLink>,
    public_access: Option<PublicAccess>,
    ttl: Duration,
    state: Mutex<CacheState>,
}

impl OverviewService {
    pub fn new(
        systemd: Arc<dyn SystemdInspector>,
        prometheus: Arc<dyn PrometheusClient>,
        llm: Arc<dyn LlmTelemetryReader>,
        static_links: Vec<DashboardLink>,
        public_access: Option<PublicAccess>,
    ) -> Self {
        Self::with_ttl(systemd, prometheus, llm, static_links, public_access, OVERVIEW_TTL)
    }

    pub fn with_ttl(
        systemd: Arc<dyn SystemdInspector>,
        prometheus: Arc<dyn PrometheusClient>,
        llm: Arc<dyn LlmTelemetryReader>,
        static_links: Vec<DashboardLink>,
        public_access: Option<PublicAccess>,
        ttl: Duration,
    ) -> Self {
        Self {
            systemd,
            prometheus,
            llm,
            static_links,
            public_access,
            ttl,
            state: Mutex::new(CacheState { cached: None }),
        }
    }

    /// The shared overview. Concurrent callers wait on one build and then read
    /// the fresh cache, so the upstream cost is paid once per TTL.
    pub async fn overview(&self) -> DashboardOverview {
        let mut state = self.state.lock().await;

        if let Some((at, payload)) = &state.cached
            && at.elapsed() < self.ttl
        {
            return payload.clone();
        }

        // Only a completed build is cached: a rejection would show a stale
        // "healthy" picture for the whole TTL after Prometheus recovers.
        let payload = self.build().await;
        state.cached = Some((Instant::now(), payload.clone()));
        payload
    }

    async fn build(&self) -> DashboardOverview {
        let services = self.systemd.list_services().await;

        let (cpu, ram, disk, cpu_cores, disk_total, disk_avail, ram_total, ram_avail) = tokio::join!(
            self.prometheus.query(CPU_QUERY),
            self.prometheus.query(RAM_QUERY),
            self.prometheus.query(DISK_QUERY),
            self.prometheus.query(CPU_CORES_QUERY),
            self.prometheus.query(DISK_TOTAL_QUERY),
            self.prometheus.query(DISK_AVAIL_QUERY),
            self.prometheus.query(RAM_TOTAL_QUERY),
            self.prometheus.query(RAM_AVAIL_QUERY),
        );

        let node = NodeResources {
            cpu,
            ram,
            disk,
            cpu_cores,
            ram_bytes: capacity(ram_avail, ram_total),
            disk_bytes: capacity(disk_avail, disk_total),
        };

        let llm = self.llm.read();

        DashboardOverview {
            services: services.clone(),
            node,
            links: build_links(&self.static_links, &services),
            llm,
            access: self.public_access.clone(),
        }
    }
}

/// Builds a used/total pair from an "available" and a "total" reading.
///
/// `avail` is the free space Prometheus reports, which is not the same as
/// unused space: the filesystem reserves blocks for root. The dashboard's
/// percentage has always been computed from `avail`, so `used` is derived the
/// same way to keep the figure and its denominator telling the same story.
///
/// Either side null yields a null pair, never a zero: a "0 GB of 0 GB" reading
/// would look like an empty disk rather than an unanswered query.
fn capacity(avail: Option<f64>, total: Option<f64>) -> Capacity {
    match (avail, total) {
        (Some(avail), Some(total)) if total > 0.0 => Capacity {
            used: Some(total - avail),
            total: Some(total),
        },
        _ => Capacity::empty(),
    }
}

fn build_links(static_links: &[DashboardLink], services: &[Service]) -> Vec<DashboardLink> {
    let mut links = static_links.to_vec();
    for service in services {
        if !service.has_web || service.state != "running" {
            continue;
        }
        for host in &service.hosts {
            links.push(DashboardLink {
                url: format!("https://{host}"),
                label: service.name.clone(),
            });
        }
    }
    links
}

#[cfg(test)]
mod tests {
    use std::sync::atomic::{AtomicUsize, Ordering};

    use async_trait::async_trait;

    use super::*;
    use crate::dashboard::model::{LlmMetrics, ServiceKind};

    struct NoLlm;

    impl LlmTelemetryReader for NoLlm {
        fn read(&self) -> LlmMetrics {
            LlmMetrics::no_sample()
        }
    }

    struct StubPrometheus {
        cpu: Option<f64>,
        cores: Option<f64>,
        ram: Option<f64>,
        disk: Option<f64>,
        disk_total: Option<f64>,
        disk_avail: Option<f64>,
        ram_total: Option<f64>,
        ram_avail: Option<f64>,
        calls: AtomicUsize,
    }

    impl StubPrometheus {
        fn all_none() -> Self {
            Self {
                cpu: None,
                cores: None,
                ram: None,
                disk: None,
                disk_total: None,
                disk_avail: None,
                ram_total: None,
                ram_avail: None,
                calls: AtomicUsize::new(0),
            }
        }
    }

    #[async_trait]
    impl PrometheusClient for StubPrometheus {
        async fn query(&self, promql: &str) -> Option<f64> {
            self.calls.fetch_add(1, Ordering::SeqCst);
            match promql {
                CPU_QUERY => self.cpu,
                CPU_CORES_QUERY => self.cores,
                RAM_QUERY => self.ram,
                DISK_QUERY => self.disk,
                DISK_TOTAL_QUERY => self.disk_total,
                DISK_AVAIL_QUERY => self.disk_avail,
                RAM_TOTAL_QUERY => self.ram_total,
                RAM_AVAIL_QUERY => self.ram_avail,
                _ => None,
            }
        }

        async fn query_range(&self, _promql: &str, _window: u64, _steps: u64) -> Vec<f64> {
            Vec::new()
        }
    }

    struct StubSystemd {
        services: Vec<Service>,
        calls: AtomicUsize,
    }

    #[async_trait]
    impl SystemdInspector for StubSystemd {
        async fn list_services(&self) -> Vec<Service> {
            self.calls.fetch_add(1, Ordering::SeqCst);
            self.services.clone()
        }
    }

    fn service(name: &str, state: &str, has_web: bool, hosts: &[&str]) -> Service {
        Service {
            name: name.to_owned(),
            state: state.to_owned(),
            kind: ServiceKind::Running,
            result: "success".to_owned(),
            schedule: None,
            has_web,
            hosts: hosts.iter().map(|host| (*host).to_owned()).collect(),
        }
    }

    fn access() -> Option<PublicAccess> {
        Some(PublicAccess {
            base_url: "https://router.test/v1".to_owned(),
            model: "free".to_owned(),
            api_key: "sk-test".to_owned(),
            curl: "curl …".to_owned(),
        })
    }

    fn overview_service(systemd: Arc<dyn SystemdInspector>, prometheus: Arc<dyn PrometheusClient>) -> OverviewService {
        OverviewService::new(systemd, prometheus, Arc::new(NoLlm), Vec::new(), access())
    }

    #[tokio::test]
    async fn preserves_null_when_every_scrape_fails() {
        let overview = overview_service(
            Arc::new(StubSystemd {
                services: vec![service("caddy", "running", false, &[])],
                calls: AtomicUsize::new(0),
            }),
            Arc::new(StubPrometheus::all_none()),
        )
        .overview()
        .await;

        assert_eq!(overview.node.cpu, None);
        assert_eq!(overview.node.ram, None);
        assert_eq!(overview.node.disk, None);
        assert_eq!(overview.node.cpu_cores, None);
        assert_eq!(overview.llm.reachable, None);
        assert_eq!(overview.llm.latency_ms, None);
        assert_eq!(overview.llm.model, None);
    }

    #[tokio::test]
    async fn publishes_only_the_node_fields_the_sheet_renders() {
        let overview = overview_service(
            Arc::new(StubSystemd {
                services: Vec::new(),
                calls: AtomicUsize::new(0),
            }),
            Arc::new(StubPrometheus::all_none()),
        )
        .overview()
        .await;

        let mut keys = serde_json::to_value(&overview.node)
            .unwrap()
            .as_object()
            .unwrap()
            .keys()
            .cloned()
            .collect::<Vec<_>>();
        keys.sort();
        assert_eq!(keys, vec!["cpu", "cpuCores", "disk", "diskBytes", "ram", "ramBytes"]);
    }

    #[tokio::test]
    async fn passes_measured_values_straight_through() {
        let mut prometheus = StubPrometheus::all_none();
        prometheus.cpu = Some(7.0);
        prometheus.cores = Some(8.0);

        let overview = overview_service(
            Arc::new(StubSystemd {
                services: Vec::new(),
                calls: AtomicUsize::new(0),
            }),
            Arc::new(prometheus),
        )
        .overview()
        .await;

        assert_eq!(overview.node.cpu, Some(7.0));
        assert_eq!(overview.node.cpu_cores, Some(8.0));
    }

    #[tokio::test]
    async fn links_only_services_that_are_both_web_facing_and_running() {
        let overview = overview_service(
            Arc::new(StubSystemd {
                services: vec![
                    service("hub", "running", true, &["hub.example.test"]),
                    service("hub-broken", "failed", true, &["broken.example.test"]),
                    service("headless", "running", false, &[]),
                ],
                calls: AtomicUsize::new(0),
            }),
            Arc::new(StubPrometheus::all_none()),
        )
        .overview()
        .await;

        assert_eq!(
            overview.links,
            vec![DashboardLink {
                url: "https://hub.example.test".to_owned(),
                label: "hub".to_owned()
            }]
        );
    }

    #[tokio::test]
    async fn emits_one_link_per_published_hostname_not_one_per_unit() {
        let overview = overview_service(
            Arc::new(StubSystemd {
                services: vec![service(
                    "scraper",
                    "running",
                    true,
                    &["scraper.example.test", "api.example.test"],
                )],
                calls: AtomicUsize::new(0),
            }),
            Arc::new(StubPrometheus::all_none()),
        )
        .overview()
        .await;

        assert_eq!(overview.links.len(), 2);
        assert_eq!(overview.links[0].url, "https://scraper.example.test");
        assert_eq!(overview.links[1].url, "https://api.example.test");
        assert_eq!(overview.links[1].label, "scraper");
    }

    #[tokio::test]
    async fn memoises_concurrent_calls_onto_one_upstream_round_trip() {
        let systemd = Arc::new(StubSystemd {
            services: vec![service("caddy", "running", false, &[])],
            calls: AtomicUsize::new(0),
        });
        let service = overview_service(systemd.clone(), Arc::new(StubPrometheus::all_none()));

        let (a, b, c) = tokio::join!(service.overview(), service.overview(), service.overview());
        assert_eq!(a, b);
        assert_eq!(b, c);
        assert_eq!(systemd.calls.load(Ordering::SeqCst), 1);
    }

    #[tokio::test]
    async fn queries_only_the_series_it_renders() {
        let prometheus = Arc::new(StubPrometheus::all_none());
        let _ = overview_service(
            Arc::new(StubSystemd {
                services: Vec::new(),
                calls: AtomicUsize::new(0),
            }),
            prometheus.clone(),
        )
        .overview()
        .await;

        assert_eq!(prometheus.calls.load(Ordering::SeqCst), 8);
    }

    #[tokio::test]
    async fn keeps_the_cpu_core_count_independent_of_the_cpu_percentage() {
        let mut prometheus = StubPrometheus::all_none();
        prometheus.cpu = Some(55.0);
        prometheus.cores = None;

        let overview = overview_service(
            Arc::new(StubSystemd {
                services: Vec::new(),
                calls: AtomicUsize::new(0),
            }),
            Arc::new(prometheus),
        )
        .overview()
        .await;

        assert_eq!(overview.node.cpu, Some(55.0));
        assert_eq!(overview.node.cpu_cores, None);
    }

    #[tokio::test]
    async fn reports_a_denominator_alongside_each_percentage() {
        let mut prometheus = StubPrometheus::all_none();
        prometheus.disk_total = Some(123_690_532_864.0);
        prometheus.disk_avail = Some(22_370_123_776.0);
        prometheus.ram_total = Some(16_763_211_776.0);
        prometheus.ram_avail = Some(9_221_988_352.0);
        prometheus.cores = Some(8.0);

        let overview = overview_service(
            Arc::new(StubSystemd {
                services: Vec::new(),
                calls: AtomicUsize::new(0),
            }),
            Arc::new(prometheus),
        )
        .overview()
        .await;

        assert_eq!(overview.node.cpu_cores, Some(8.0));
        assert_eq!(overview.node.disk_bytes.total, Some(123_690_532_864.0));
        assert_eq!(
            overview.node.disk_bytes.used,
            Some(123_690_532_864.0 - 22_370_123_776.0)
        );
        assert_eq!(overview.node.ram_bytes.total, Some(16_763_211_776.0));
        assert_eq!(overview.node.ram_bytes.used, Some(16_763_211_776.0 - 9_221_988_352.0));
    }

    #[tokio::test]
    async fn keeps_a_null_total_when_only_the_capacity_query_fails() {
        let mut prometheus = StubPrometheus::all_none();
        prometheus.cpu = Some(55.0);
        prometheus.ram = Some(55.0);
        prometheus.ram_total = None;
        prometheus.ram_avail = Some(55.0);

        let overview = overview_service(
            Arc::new(StubSystemd {
                services: Vec::new(),
                calls: AtomicUsize::new(0),
            }),
            Arc::new(prometheus),
        )
        .overview()
        .await;

        assert_eq!(overview.node.ram, Some(55.0));
        assert_eq!(overview.node.ram_bytes, Capacity::empty());
    }

    #[tokio::test]
    async fn refuses_to_report_a_zero_total() {
        let mut prometheus = StubPrometheus::all_none();
        prometheus.disk_total = Some(0.0);
        prometheus.disk_avail = Some(10.0);

        let overview = overview_service(
            Arc::new(StubSystemd {
                services: Vec::new(),
                calls: AtomicUsize::new(0),
            }),
            Arc::new(prometheus),
        )
        .overview()
        .await;

        assert_eq!(overview.node.disk_bytes, Capacity::empty());
    }
}
