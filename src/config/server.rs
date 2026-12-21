use laravel::config;
use laravel::config::Env;
use laravel::config::server::Server;

#[config::section]
fn server(env: &Env) -> Server {
    let mut server = Server::from_env(env);

    if env.get::<String>("SERVER_PORT").is_none() {
        server.port = env.get::<u16>("PORT").unwrap_or(4003);
    }

    server
}
