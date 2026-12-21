use laravel::http::{HeaderValue, Next, header, middleware};
use laravel::prelude::*;

/// Documents are short-lived at the edge: telemetry is live, but a CDN or
/// browser may reuse the page for a few minutes while a stale copy revalidates.
#[middleware]
pub async fn cache_headers(request: Request, next: Next) -> Response {
    let mut response = next.run(request).await;
    response.headers_mut().insert(
        header::CACHE_CONTROL,
        HeaderValue::from_static("public, max-age=300, stale-while-revalidate=60"),
    );
    response
}
