use laravel::prelude::*;

use crate::http::handlers::{dashboard, health, portfolio};

pub fn routes(route: &mut Router) {
    route.get("/", portfolio::root);
    route.get("/healthz", health::healthz);
    route.get("/up", health::up);
    route.get("/id", portfolio::portfolio);
    route.get("/en", portfolio::portfolio);
    route.get("/id/dashboard", dashboard::page);
    route.get("/en/dashboard", dashboard::page);
    route.fallback(portfolio::fallback);
}
