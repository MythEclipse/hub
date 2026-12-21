use laravel::http::{Next, middleware};
use laravel::prelude::*;

/// Echoes a caller's request id or assigns a fresh one, on every response.
///
/// A proxy's id is kept so logs across Caddy and the app share one key, but
/// only when it is short and printable; anything else is replaced rather than
/// reflected into a header.
#[middleware]
pub async fn request_id(request: Request, next: Next) -> Response {
    let incoming = request
        .header("x-request-id")
        .filter(|value| !value.is_empty() && value.len() <= 128 && value.bytes().all(|byte| byte.is_ascii_graphic()))
        .map(str::to_owned);

    let id = incoming.unwrap_or_else(|| uuid::Uuid::new_v4().to_string());
    let mut response = next.run(request).await;

    if let Ok(value) = laravel::http::HeaderValue::from_str(&id) {
        response
            .headers_mut()
            .insert(laravel::http::header::HeaderName::from_static("x-request-id"), value);
    }

    response
}
