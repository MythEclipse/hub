use laravel::http::{HeaderValue, Next, header, middleware};
use laravel::prelude::*;

#[middleware]
pub async fn no_store(request: Request, next: Next) -> Response {
    let mut response = next.run(request).await;
    response
        .headers_mut()
        .insert(header::CACHE_CONTROL, HeaderValue::from_static("no-store"));
    response
}
