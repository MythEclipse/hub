use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

use crate::dashboard;
use crate::http::seo::{self, Locale, PageKind};

pub async fn root(request: Request) -> Redirect {
    let locale = seo::resolve_locale("/", request.header("accept-language"));
    Redirect::to(format!("/{}", locale.code()))
}

pub async fn portfolio(request: Request) -> Page {
    let locale = seo::locale_from_path(request.path()).unwrap_or(Locale::Id);
    let json_ld = seo::apply_head(&request, locale, PageKind::Portfolio);
    let overview = dashboard::shared_overview().overview().await;

    inertia::render(
        "Portfolio",
        props! {
            locale => locale.code(),
            overview => overview,
        },
    )
    .with_view_data("json_ld", json_ld)
}

/// Any unmatched single segment is an unknown locale prefix, not a page.
/// Missing hashed assets and other static-looking paths answer a plain 404,
/// never the HTML fallback. Remaining multi-segment paths render the 404
/// Inertia error page.
pub async fn fallback(request: Request) -> laravel::Result<Response> {
    let path = request.path();
    let segments: Vec<&str> = path.split('/').filter(|segment| !segment.is_empty()).collect();

    if path.starts_with("/assets/")
        || path.starts_with("/build/")
        || segments.last().is_some_and(|segment| segment.contains('.'))
    {
        return Ok((laravel::http::StatusCode::NOT_FOUND, "Not Found").into_response());
    }

    if segments.len() == 1 && !segments[0].contains('.') {
        return Ok(Redirect::to("/").into_response());
    }

    Err(laravel::abort(404))
}
