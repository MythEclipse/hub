use laravel::config::Section;

/// Application settings for the public hub surface.
///
/// The router key is a deliberately published credential: visitors are meant to
/// call the same OpenAI-compatible endpoint that serves the dashboard reading.
/// It stays configurable so it can be rotated without a rebuild.
#[derive(Debug, Clone, Section)]
pub struct Hub {
    #[env("PROMETHEUS_URL", default = "http://127.0.0.1:9090")]
    pub prometheus_url: String,

    #[env("GITHUB_REPO_URL", default = "https://github.com/asepharyana/hub")]
    pub github_repo_url: String,

    #[env("LLM_ROUTER_URL", default = "https://ai.asepharyana.my.id/v1")]
    pub llm_router_url: String,

    #[env("LLM_ROUTER_MODEL", default = "free")]
    pub llm_router_model: String,

    #[env("LLM_ROUTER_API_KEY", default = "sk-5281d60771dcd653-qqmle7-a599e66e")]
    pub llm_router_api_key: String,
}

impl Hub {
    pub fn router_url(&self) -> String {
        self.llm_router_url.trim_end_matches('/').to_owned()
    }
}
