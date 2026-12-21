# syntax=docker/dockerfile:1

# Frontend assets: Vite Plus builds resources/js + resources/css into public/build.
FROM node:24-slim AS frontend
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json vite.config.ts ./
COPY resources ./resources
COPY public ./public
RUN npm run build

# Rust server: compiles the Laravel for Rust application to one binary.
FROM rust:1-bookworm AS backend
WORKDIR /app
COPY Cargo.toml Cargo.lock build.rs ./
COPY src ./src
RUN cargo build --release --locked

# Runtime: binary + views + built assets + a writable storage directory.
FROM debian:bookworm-slim AS runner
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl \
 && rm -rf /var/lib/apt/lists/* \
 && useradd --system --uid 10001 --home-dir /app --shell /usr/sbin/nologin app

WORKDIR /app
ENV APP_ENV=production \
    APP_DEBUG=false \
    APP_BASE_PATH=/app \
    SERVER_HOST=0.0.0.0 \
    SERVER_PORT=4003

COPY --from=backend  /app/target/release/hub /app/hub
COPY --from=frontend /app/public            /app/public
COPY --from=frontend /app/resources/views   /app/resources/views
RUN mkdir -p /app/storage && chown -R app:app /app/storage

USER app
EXPOSE 4003

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD curl --fail --silent http://127.0.0.1:4003/healthz || exit 1

CMD ["/app/hub"]
