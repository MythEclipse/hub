# syntax=docker/dockerfile:1
# Single-stage multi-arch runtime for the prebuilt static musl binaries
# produced by .github/workflows/release.yml (amd64 + arm64). The Docker context
# staged by that workflow contains:
#   amd64/hub, arm64/hub, public/, resources/views/
# No Rust or Node toolchain runs inside the image.
FROM alpine:3.21

ARG APP_VERSION=unknown
# Declared so buildx's predefined per-platform value is usable in COPY.
ARG TARGETARCH
LABEL org.opencontainers.image.title="hub" \
      org.opencontainers.image.version="${APP_VERSION}" \
      org.opencontainers.image.source="https://github.com/mytheclipse/hub"

RUN apk add --no-cache ca-certificates \
    && addgroup -S hub \
    && adduser -S -G hub -h /opt/hub -s /sbin/nologin hub \
    && mkdir -p /opt/hub \
    && chown -R hub:hub /opt/hub

WORKDIR /opt/hub

# TARGETARCH is set by buildx to amd64 or arm64; each binary is static musl.
COPY --chmod=0755 ${TARGETARCH}/hub ./hub
COPY --chown=hub:hub public ./public
COPY --chown=hub:hub resources/views ./resources/views

ENV APP_ENV=production \
    APP_DEBUG=false \
    APP_BASE_PATH=/opt/hub \
    SERVER_HOST=0.0.0.0 \
    SERVER_PORT=4003 \
    PORT=4003

USER hub
EXPOSE 4003

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD ["wget", "-q", "-O", "/dev/null", "http://127.0.0.1:4003/healthz"]

ENTRYPOINT ["/opt/hub/hub"]
