use laravel::foundation::ApplicationBuilder;

/// Boots the application for tests with fast, in-memory fallbacks and no
/// database or session dependencies.
pub fn configure() -> ApplicationBuilder {
    crate::app::configure()
        .for_testing(env!("CARGO_MANIFEST_DIR"))
        .with_envs([
            ("APP_ENV", "testing"),
            ("APP_DEBUG", "true"),
            ("CACHE_STORE", "memory"),
            ("FEATURE_STORE", "memory"),
            ("INERTIA_SSR", "false"),
            ("QUEUE_CONNECTION", "sync"),
            ("SESSION_DRIVER", "memory"),
        ])
}

pub fn create() -> laravel::Application {
    configure().create()
}
