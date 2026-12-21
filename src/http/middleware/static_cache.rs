use laravel::http::{HeaderValue, Next, header, middleware};
use laravel::prelude::*;

/// Cache policy for files served straight from `public/`.
///
/// Hashed Vite assets never change under the same name, so they are immutable
/// for a year. Every other public file (favicons, brand art, robots.txt) may
/// be replaced by a deploy and must revalidate within five minutes. Pages keep
/// the policy set by the `web` group's `cache_headers` middleware.
#[middleware]
pub async fn static_cache(request: Request, next: Next) -> Response {
    let path = request.path().to_owned();
    let mut response = next.run(request).await;

    if !response.status().is_success() {
        return response;
    }

    let policy = if path.starts_with("/build/assets/") || path.starts_with("/assets/") {
        Some("public, max-age=31536000, immutable")
    } else if is_public_file(&path) {
        Some("public, max-age=300, must-revalidate")
    } else {
        None
    };

    if let Some(policy) = policy {
        response
            .headers_mut()
            .insert(header::CACHE_CONTROL, HeaderValue::from_static(policy));
    }

    response
}

fn is_public_file(path: &str) -> bool {
    if path.starts_with("/api/") || path.starts_with("/build/") {
        return false;
    }
    let last = path.rsplit('/').next().unwrap_or("");
    last.contains('.')
}
