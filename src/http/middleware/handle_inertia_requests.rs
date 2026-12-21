use laravel::inertia::{self, Props, props};
use laravel::prelude::*;

use crate::http::seo::{SITE_NAME, resolve_locale};

pub struct HandleInertiaRequests;

impl inertia::Middleware for HandleInertiaRequests {
    async fn share(&self, request: &Request) -> laravel::Result<Props> {
        let locale = resolve_locale(request.path(), request.header("accept-language"));

        Ok(props! {
            appName => SITE_NAME,
            locale => locale.code(),
        })
    }

    fn error_page(&self) -> Option<&str> {
        Some("Error")
    }
}
