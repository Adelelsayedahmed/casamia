# The backup image (research R15): the Postgres 16 client tools that match the database, rclone
# for the S3 bucket (Cloudflare R2) and supercronic for the nightly schedule. Runs as `postgres`.
FROM postgres:16.16-alpine

# Exact versions, checked against their published SHA-256 sums.
ARG TARGETARCH
ARG RCLONE_VERSION=1.76.1
ARG SUPERCRONIC_VERSION=0.2.52
RUN set -eu; \
    case "$TARGETARCH" in \
      amd64) \
        rclone_sha=76e009a1d5d9325eeec3f9e0f6140c48f7b06a8cc66cec4d8ce8f1024ffa6c31; \
        cron_sha=e618162b8c48b42027460defcfebf68349011c99c65e263a9965623a035be48f ;; \
      arm64) \
        rclone_sha=3eef4b7ed3f71f9d8c37ab63939caafb35f61441819bb91c53b4ce5c1181c698; \
        cron_sha=24b5a952bd025cb4d49f900b9c68e3d7c525e155296b08457cb9bc6514be2a1d ;; \
      *) echo "The backup image is built for amd64 and arm64, not $TARGETARCH." >&2; exit 1 ;; \
    esac; \
    cd /tmp; \
    wget -q -O rclone.zip \
      "https://github.com/rclone/rclone/releases/download/v${RCLONE_VERSION}/rclone-v${RCLONE_VERSION}-linux-${TARGETARCH}.zip"; \
    echo "$rclone_sha  rclone.zip" | sha256sum -c -; \
    unzip -q rclone.zip; \
    install -m 755 "rclone-v${RCLONE_VERSION}-linux-${TARGETARCH}/rclone" /usr/local/bin/rclone; \
    wget -q -O supercronic \
      "https://github.com/aptible/supercronic/releases/download/v${SUPERCRONIC_VERSION}/supercronic-linux-${TARGETARCH}"; \
    echo "$cron_sha  supercronic" | sha256sum -c -; \
    install -m 755 supercronic /usr/local/bin/supercronic; \
    rm -rf /tmp/*

COPY --chmod=755 entrypoint.sh backup.sh restore.sh /usr/local/bin/
USER postgres
WORKDIR /tmp
ENTRYPOINT ["entrypoint.sh"]
