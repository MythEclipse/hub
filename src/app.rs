use laravel::foundation::ApplicationBuilder;
use laravel::{Application, inertia};

use crate::http::middleware::HandleInertiaRequests;
use crate::http::middleware::cache_headers::cache_headers;
use crate::http::middleware::no_store::no_store;
use crate::http::middleware::request_id::request_id;
use crate::http::middleware::static_cache::static_cache;
use crate::http::seo;
use crate::routes;

pub fn configure() -> ApplicationBuilder {
    Application::configure()
        .with_routing(|routing, _| {
            routing.web(routes::web::routes).api(routes::api::routes);
        })
        .with_middleware(|middleware, _| {
            // Hub is read-only: no forms, no accounts, no session state. Dropping
            // the cookie/session/CSRF layer keeps GET pages working without an
            // APP_KEY and avoids setting a session cookie on every visit.
            middleware
                .remove::<laravel::cookie::EncryptCookies>()
                .remove::<laravel::session::StartSession>()
                .remove::<laravel::http::middleware::PreventRequestForgery>()
                .trust_proxies(["127.0.0.1", "::1"])
                .trust_hosts([
                    "asepharyana.my.id",
                    "hub.asepharyana.my.id",
                    "localhost",
                    "127.0.0.1",
                    "::1",
                ])
                // Global middleware also wraps files served from `public/`,
                // which bypass route groups.
                .append(request_id)
                .append(static_cache)
                .web(|web| {
                    web.append(cache_headers)
                        .append(inertia::middleware(HandleInertiaRequests));
                })
                .api(|api| {
                    api.append(no_store);
                });
        })
        .with_head(|head, _| {
            head.defaults(seo::default_head());
        })
}

pub fn create() -> Application {
    configure().create()
}
