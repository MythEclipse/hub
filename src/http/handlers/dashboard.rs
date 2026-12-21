use laravel::inertia::{self, Page, props};
use laravel::prelude::*;

use crate::dashboard;
use crate::dashboard::model::DashboardOverview;
use crate::http::seo::{self, Locale, PageKind};

pub async fn page(request: Request) -> Page {
    let locale = seo::locale_from_path(request.path()).unwrap_or(Locale::Id);
    let json_ld = seo::apply_head(&request, locale, PageKind::Dashboard);
    let overview = dashboard::shared_overview().overview().await;

    inertia::render(
        "Dashboard",
        props! {
            locale => locale.code(),
            overview => overview,
        },
    )
    .with_view_data("json_ld", json_ld)
}

pub async fn overview() -> Json<DashboardOverview> {
    Json(dashboard::shared_overview().overview().await)
}
