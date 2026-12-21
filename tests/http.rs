use laravel::testing::prelude::*;

#[laravel::test]
async fn healthz_reports_ok_and_asset_readiness(app: Application) {
    app.get("/healthz")
        .await
        .assert_ok()
        .assert_json(json!({ "status": "ok", "spa": "ready" }));
}

#[laravel::test]
async fn the_root_redirects_to_the_detected_locale(app: Application) {
    app.get("/")
        .header("accept-language", "en-US,en;q=0.9")
        .await
        .assert_redirect_to("/en");

    app.get("/")
        .header("accept-language", "id-ID,id;q=0.9")
        .await
        .assert_redirect_to("/id");
}

#[laravel::test]
async fn the_portfolio_renders_the_inertia_page_with_locale_and_overview(app: Application) {
    app.get("/id")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Portfolio")
        .equals("locale", "id")
        .has("overview")
        .has("overview.services")
        .has("overview.node")
        .has("overview.llm")
        .has("appName");
}

#[laravel::test]
async fn the_dashboard_renders_the_inertia_page_with_locale_and_overview(app: Application) {
    app.get("/en/dashboard")
        .await
        .assert_ok()
        .assert_inertia()
        .component("Dashboard")
        .equals("locale", "en")
        .has("overview.node.cpu")
        .has("overview.node.ram")
        .has("overview.node.disk")
        .has("overview.llm.reachable");
}

#[laravel::test]
async fn the_overview_api_returns_the_dashboard_payload(app: Application) {
    app.get("/api/overview")
        .await
        .assert_ok()
        .assert_header("cache-control", "no-store")
        .assert_json_structure(json!({
            "services": [],
            "node": ["cpu", "ram", "disk", "cpuCores", "ramBytes", "diskBytes"],
            "links": [],
            "llm": ["reachable", "model", "latencyMs", "tokSpeed", "checkedAt"],
            "access": null,
        }));
}

#[laravel::test]
async fn pages_carry_cache_headers_and_a_request_id(app: Application) {
    let response = app.get("/id").header("x-request-id", "req_test_123").await;

    response
        .assert_ok()
        .assert_header("x-request-id", "req_test_123")
        .assert_header_contains("cache-control", "max-age=300");
}

#[laravel::test]
async fn a_generated_request_id_is_returned_when_none_is_sent(app: Application) {
    app.get("/healthz")
        .await
        .assert_ok()
        .assert_header_present("x-request-id");
}

#[laravel::test]
async fn pages_emit_localized_seo_head_and_json_ld(app: Application) {
    let response = app.get("/en/dashboard").await;

    response
        .assert_ok()
        .assert_head()
        .title("Live Infrastructure — Signal Room");

    let html = response.text();
    assert!(html.contains("application/ld+json"));
    assert!(html.contains("https://schema.org"));
    assert!(html.contains("lang=\"en\""));
    for needle in [
        "rel=\"canonical\"",
        "hreflang=\"id\"",
        "hreflang=\"en\"",
        "hreflang=\"x-default\"",
        "property=\"og:url\"",
        "property=\"og:image\"",
        "property=\"og:image:type\"",
        "property=\"og:locale:alternate\"",
        "name=\"twitter:card\"",
        "name=\"twitter:title\"",
        "name=\"twitter:description\"",
        "name=\"twitter:image\"",
    ] {
        assert!(html.contains(needle), "head is missing {needle}");
    }
    assert_eq!(html.matches("property=\"og:title\"").count(), 1);
    assert_eq!(html.matches("property=\"og:url\"").count(), 1);
    assert_eq!(html.matches("property=\"og:image\"").count(), 1);
    assert_eq!(html.matches("application/ld+json").count(), 1);
}

#[laravel::test]
async fn forwarded_proxy_headers_become_the_public_origin(app: Application) {
    let html = app
        .get("/id")
        .header("x-forwarded-proto", "https")
        .header("x-forwarded-host", "asepharyana.my.id")
        .await
        .assert_ok()
        .text();

    assert!(html.contains("https://asepharyana.my.id/id"));
    assert!(!html.contains("http://localhost/id"));
}

#[laravel::test]
async fn an_unknown_locale_prefix_redirects_home(app: Application) {
    app.get("/zz").await.assert_redirect_to("/");
}

#[laravel::test]
async fn an_unknown_multi_segment_path_is_not_found(app: Application) {
    app.get("/nope/deep").await.assert_not_found();
}

#[laravel::test]
async fn the_framework_health_endpoint_answers_ok(app: Application) {
    app.get("/up").await.assert_ok();
}

#[laravel::test]
async fn an_unknown_api_path_answers_json_not_found(app: Application) {
    let response = app.get("/api/does-not-exist").await;
    response.assert_not_found();
    response.assert_header_contains("content-type", "application/json");
}

#[laravel::test]
async fn unknown_pages_render_the_crt_error_page(app: Application) {
    let response = app.get("/unknown/path").await;
    response
        .assert_not_found()
        .assert_inertia()
        .component("Error")
        .equals("error.status", 404);
}

#[laravel::test]
async fn hashed_build_assets_are_immutable_and_other_public_files_revalidate(app: Application) {
    let manifest: serde_json::Value =
        serde_json::from_str(&std::fs::read_to_string("public/build/manifest.json").unwrap()).unwrap();
    let entry = manifest["resources/js/app.tsx"]["file"].as_str().unwrap();
    let asset_path = format!("/build/{entry}");

    let asset = app.get(&asset_path).await;
    asset.assert_ok();
    asset.assert_header("cache-control", "public, max-age=31536000, immutable");
    assert!(asset.header("x-request-id").is_some());

    let brand = app.get("/brand/logo-mark.png").await;
    brand.assert_ok();
    brand.assert_header("cache-control", "public, max-age=300, must-revalidate");
    brand.assert_header("content-type", "image/png");
}

#[laravel::test]
async fn missing_hashed_assets_answer_plain_not_found(app: Application) {
    let response = app.get("/build/assets/does-not-exist.js").await;
    response.assert_not_found();
    assert!(!response.text().contains("<!DOCTYPE html>"));
}
