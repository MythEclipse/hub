use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Service {
    pub name: String,
    pub state: String,
    pub kind: ServiceKind,
    pub result: String,
    pub schedule: Option<Schedule>,
    pub has_web: bool,
    pub hosts: Vec<String>,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum ServiceKind {
    Running,
    Oneshot,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct Schedule {
    pub last_run: i64,
    pub next_run: Option<i64>,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq)]
pub struct Capacity {
    pub used: Option<f64>,
    pub total: Option<f64>,
}

impl Capacity {
    pub fn empty() -> Self {
        Self {
            used: None,
            total: None,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct NodeResources {
    pub cpu: Option<f64>,
    pub ram: Option<f64>,
    pub disk: Option<f64>,
    pub cpu_cores: Option<f64>,
    pub ram_bytes: Capacity,
    pub disk_bytes: Capacity,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct LlmMetrics {
    pub reachable: Option<bool>,
    pub model: Option<String>,
    pub latency_ms: Option<u64>,
    pub tok_speed: Option<f64>,
    pub checked_at: Option<i64>,
}

impl LlmMetrics {
    pub fn no_sample() -> Self {
        Self {
            reachable: None,
            model: None,
            latency_ms: None,
            tok_speed: None,
            checked_at: None,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct DashboardLink {
    pub url: String,
    pub label: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct PublicAccess {
    pub base_url: String,
    pub model: String,
    pub api_key: String,
    pub curl: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct DashboardOverview {
    pub services: Vec<Service>,
    pub node: NodeResources,
    pub links: Vec<DashboardLink>,
    pub llm: LlmMetrics,
    pub access: Option<PublicAccess>,
}
