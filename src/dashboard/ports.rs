use async_trait::async_trait;

use super::model::{LlmMetrics, Service};

#[async_trait]
pub trait SystemdInspector: Send + Sync {
    async fn list_services(&self) -> Vec<Service>;
}

#[async_trait]
pub trait PrometheusClient: Send + Sync {
    async fn query(&self, promql: &str) -> Option<f64>;
    async fn query_range(&self, promql: &str, window_seconds: u64, steps: u64) -> Vec<f64>;
}

#[derive(Debug, Clone, PartialEq)]
pub struct LlmProbeSample {
    pub ok: bool,
    pub latency_ms: Option<u64>,
    pub model: Option<String>,
    pub tok_speed: Option<f64>,
    pub checked_at: i64,
}

impl LlmProbeSample {
    pub fn metrics(&self) -> LlmMetrics {
        LlmMetrics {
            reachable: Some(self.ok),
            model: self.model.clone(),
            latency_ms: self.latency_ms,
            tok_speed: self.tok_speed,
            checked_at: Some(self.checked_at),
        }
    }
}

pub trait LlmTelemetryReader: Send + Sync {
    fn read(&self) -> LlmMetrics;
}

#[async_trait]
pub trait LlmRouterProbe: Send + Sync {
    /// `Err` means the probe itself rejected. Production maps every transport
    /// failure to `Ok(failed sample)`; the error arm exists so a panicking or
    /// misbehaving probe is still recorded as unreachable instead of leaving a
    /// stale green reading.
    async fn probe(&self) -> Result<LlmProbeSample, String>;
}
