# Casamia nightly backup (research.md R15): pg_dump from the matching Postgres 16 client, rclone to
# S3-compatible storage (Cloudflare R2), supercronic for the schedule. Build context: deploy/backup.
FROM postgres:16.16-bookworm

ARG TARGETARCH
ARG SUPERCRONIC_VERSION=v0.2.52
ARG SUPERCRONIC_SHA256_AMD64=e618162b8c48b42027460defcfebf68349011c99c65e263a9965623a035be48f
ARG SUPERCRONIC_SHA256_ARM64=24b5a952bd025cb4d49f900b9c68e3d7c525e155296b08457cb9bc6514be2a1d
ARG RCLONE_VERSION=v1.76.0
ARG RCLONE_SHA256_AMD64=b00f00b3266c3764413afe599d3ec316f6f43b3e0ea8a0bc1d186d2133e46df7
ARG RCLONE_SHA256_ARM64=ee169016675e23a69d77240565133ff7dbc9b33d16fa8f7053d4af39f1eaeb78

RUN set -eux; \
    apt-get update; \
    apt-get install -y --no-install-recommends ca-certificates curl unzip procps; \
    rm -rf /var/lib/apt/lists/*; \
    case "$TARGETARCH" in \
      amd64) sc_sum="$SUPERCRONIC_SHA256_AMD64"; rc_sum="$RCLONE_SHA256_AMD64" ;; \
      arm64) sc_sum="$SUPERCRONIC_SHA256_ARM64"; rc_sum="$RCLONE_SHA256_ARM64" ;; \
      *) echo "unsupported architecture: $TARGETARCH" >&2; exit 1 ;; \
    esac; \
    curl -fsSL -o /usr/local/bin/supercronic \
      "https://github.com/aptible/supercronic/releases/download/${SUPERCRONIC_VERSION}/supercronic-linux-${TARGETARCH}"; \
    echo "${sc_sum}  /usr/local/bin/supercronic" | sha256sum -c -; \
    chmod +x /usr/local/bin/supercronic; \
    curl -fsSL -o /tmp/rclone.zip \
      "https://downloads.rclone.org/${RCLONE_VERSION}/rclone-${RCLONE_VERSION}-linux-${TARGETARCH}.zip"; \
    echo "${rc_sum}  /tmp/rclone.zip" | sha256sum -c -; \
    unzip -q /tmp/rclone.zip -d /tmp/rclone; \
    install -m 0755 /tmp/rclone/rclone-*/rclone /usr/local/bin/rclone; \
    rm -rf /tmp/rclone /tmp/rclone.zip; \
    mkdir -p /var/lib/backup; \
    chown postgres:postgres /var/lib/backup

COPY --chmod=0755 env.sh backup.sh list.sh restore.sh healthcheck.sh entrypoint.sh /usr/local/bin/
COPY crontab /etc/backup/crontab.template

USER postgres
HEALTHCHECK --interval=60s --timeout=10s --start-period=30s --retries=3 \
  CMD ["/usr/local/bin/healthcheck.sh"]
ENTRYPOINT ["/usr/local/bin/entrypoint.sh"]
