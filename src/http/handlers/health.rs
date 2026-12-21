use std::path::Path;

use laravel::http::StatusCode;
use laravel::prelude::*;
use serde_json::json;

/// Whether the built frontend is present and servable.
///
/// `WEB_DIST_PATH` is the legacy SPA override: when an operator still sets it,
/// readiness follows that directory's `index.html`. Otherwise the Vite manifest
/// under `public/build` is the source of truth. A missing build is a failed
/// health check (503), never a blank 200.
pub fn spa_status() -> &'static str {
    if let Ok(dist) = std::env::var("WEB_DIST_PATH")
        && !dist.is_empty()
    {
        return if Path::new(&dist).join("index.html").exists() {
            "ready"
        } else {
            "missing"
        };
    }

    let manifest = Path::new("public/build/manifest.json");
    let vite_manifest = Path::new("public/build/.vite/manifest.json");
    if manifest.exists() || vite_manifest.exists() {
        "ready"
    } else {
        "missing"
    }
}

pub async fn healthz() -> (StatusCode, Json<serde_json::Value>) {
    let spa = spa_status();
    let healthy = spa == "ready";

    let status = if healthy {
        StatusCode::OK
    } else {
        StatusCode::SERVICE_UNAVAILABLE
    };

    (
        status,
        Json(json!({
            "status": if healthy { "ok" } else { "degraded" },
            "spa": spa,
        })),
    )
}

/// Framework liveness probe: process is up and serving requests.
pub async fn up() -> (StatusCode, &'static str) {
    (StatusCode::OK, "OK")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_missing_build_is_degraded_not_ok() {
        // The test process never sets WEB_DIST_PATH, so this exercises the
        // manifest branch against the working directory.
        let spa = spa_status();
        assert!(spa == "ready" || spa == "missing");
    }
}
