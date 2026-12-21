pub mod llm_probe;
pub mod llm_telemetry;
pub mod model;
pub mod overview;
pub mod ports;
pub mod prometheus;
pub mod public_access;
pub mod systemd;

use std::sync::{Arc, OnceLock};

use laravel::config;

use self::llm_probe::HttpLlmRouterProbe;
use self::llm_telemetry::LlmTelemetry;
use self::model::DashboardLink;
use self::overview::OverviewService;
use self::prometheus::PrometheusHttpClient;
use self::public_access::build_public_access;
use self::systemd::SystemdInspectorImpl;
use crate::config::hub::Hub;

/// Production wiring, built once from the validated config.
///
/// The LLM reading is a service, not PromQL: the router moved and its
/// `llm_api_*` series went with it, so the metrics are measured by calling the
/// router, not scraped.
pub fn shared_overview() -> Arc<OverviewService> {
    static OVERVIEW: OnceLock<Arc<OverviewService>> = OnceLock::new();

    OVERVIEW
        .get_or_init(|| {
            let hub = config().section::<Hub>().clone();
            let router_url = hub.router_url();
            let probe = Arc::new(HttpLlmRouterProbe::new(
                &router_url,
                &hub.llm_router_model,
                &hub.llm_router_api_key,
            ));
            let telemetry = Arc::new(LlmTelemetry::new(probe, 60_000));

            Arc::new(OverviewService::new(
                Arc::new(SystemdInspectorImpl),
                Arc::new(PrometheusHttpClient::new(&hub.prometheus_url)),
                telemetry,
                vec![DashboardLink {
                    url: hub.github_repo_url.clone(),
                    label: "GitHub".to_owned(),
                }],
                Some(build_public_access(
                    &router_url,
                    &hub.llm_router_model,
                    &hub.llm_router_api_key,
                )),
            ))
        })
        .clone()
}
