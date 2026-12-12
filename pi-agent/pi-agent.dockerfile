# syntax=docker/dockerfile:1
#
# Pinned Pi Coding Agent image for the `pi-agent` v3 sandbox workload (issue #236;
# base migrated to the Docker-provided shell image in issue #254).
# Bakes the kit tooling on top of Docker's official `shell-docker-image`, so Pi has full
# tooling parity (Liberica JDK, Maven, kubectl, Helm, Kafka CLI, Node.js, npm CLIs,
# agent-user tooling) and no runtime installs. The base already ships Node/npm, Python, Go
# and the Docker CLI + compose + buildx — those are NOT re-installed (versions are
# verified below). uv is installed by install-tooling.sh (pinned >= 0.13.8, incl. uvx;
# issue #284) because the base uv's CPython download index is too old for newer patch pins.
#
# Build/publish (descriptor is the Dockerfile frontend):
#   docker buildx build ./pi-agent -f ./pi-agent/pi-agent.yaml \
#     -t <IMAGE_PREFIX>/sbx-pi-agent:<tag> --push
#
# Local build (single arch):
#   docker buildx build ./pi-agent -f ./pi-agent/pi-agent.yaml \
#     -t <IMAGE_PREFIX>/sbx-pi-agent:local --load
#
# ARG BASE_IMAGE is Docker's official custom-workload base, pinned to its dated `:YYYYMMDD-<sha>` tag
# (nightly rebuilds) — Node/npm, Python, Go and the Docker CLI/compose/buildx come from it (Issue #254).
# ARG PI_VERSION is the Pi pin (Renovate, npm @earendil-works/pi-coding-agent).

ARG BASE_IMAGE=docker.io/sbx/shell-docker-image:20261206-c279c9da843e51b135a5be3750ffcdf8078485b4@sha256:03660a3212b09b69e60ce071600b61a77b1e97a7467249215b2957c6ca3b8789
FROM ${BASE_IMAGE}

ARG PI_VERSION=1.10.0

# The base image runs as the unprivileged `agent` user; installs need root.
USER root

COPY files/home/.local/bin/install-apt-packages.sh /tmp/kit/install-apt-packages.sh
COPY files/home/.local/bin/install-tooling.sh /tmp/kit/install-tooling.sh
COPY files/home/.local/bin/install-tooling-user.sh /tmp/kit/install-tooling-user.sh

# Root-level tooling. The base already provides Node/npm, Docker CLI + compose +
# buildx, Python and Go — those are not re-installed (uv is installed here, Issue #284).
# The JDK is installed as
# Liberica (install-tooling.sh jdk) so all kits share the same vendor/build at
# JAVA_HOME=/usr/local/java. `rm -rf /usr/local/java` forces a fresh Liberica install
# even if the base ever provides its own /usr/local/java. install-tooling.sh is
# fail-open by design; the explicit verification step below makes the build fail loud.
RUN rm -rf /usr/local/java \
 && chmod +x /tmp/kit/*.sh \
 && bash /tmp/kit/install-apt-packages.sh \
 && for t in node shfmt uv jdk maven kubectl helm kafka; do bash /tmp/kit/install-tooling.sh "$t"; done \
 && if grep -q 'FAILED' /var/log/sbx-kit-install.log 2>/dev/null; then \
      echo "ERROR: tooling install failed (transient download?) -- see /var/log/sbx-kit-install.log:"; \
      grep -B1 -A8 'FAILED' /var/log/sbx-kit-install.log; \
      exit 1; \
    fi \
 && java -version \
 && [ "$(readlink -f "$(command -v java)")" = "/usr/local/java/bin/java" ] \
 && javac -version \
 && [ "$(readlink -f "$(command -v javac)")" = "/usr/local/java/bin/javac" ] \
 && jar --version \
 && [ "$(readlink -f "$(command -v jar)")" = "/usr/local/java/bin/jar" ] \
 && shfmt --version

# npm-global CLIs. Same npm CLI set as the other kit images, plus Pi itself. Retry the
# install: the npm registry occasionally serves metadata for a just-published
# dependency before all its versions resolve (transient ETARGET).
RUN set -e; \
    for attempt in 1 2 3; do \
      if npm_config_bin_links=true npm install -g ctx7 skills prettier renovate @usebruno/cli@4.4.0 \
           @modelcontextprotocol/inspector@2.19.0 \
         && npm_config_bin_links=true npm install -g --ignore-scripts @earendil-works/pi-coding-agent@${PI_VERSION}; then \
        break; \
      fi; \
      if [ "${attempt}" = "3" ]; then exit 1; fi; \
      echo "npm install failed (attempt ${attempt}/3); retrying in 10s..." >&2; \
      sleep 10; \
    done

# Fail-closed verification: abort the build if any tool is missing or wrong.
# Node must satisfy Pi's floor (>= 22.19) — install-tooling.sh installs the
# shared Node pin (26.x), so this also proves tooling parity. Base-provided tools
# (Docker CLI, compose), uv (Issue #284) and the Liberica JDK are verified here (Issue #254).
RUN set -eux; \
    node --version; \
    [ "$(node --version | sed 's/^v//; s/\..*//')" -ge 24 ]; \
    java -version; \
    [ "$(readlink -f "$(command -v java)")" = "/usr/local/java/bin/java" ]; \
    javac -version; \
    [ "$(readlink -f "$(command -v javac)")" = "/usr/local/java/bin/javac" ]; \
    jar --version; \
    [ "$(readlink -f "$(command -v jar)")" = "/usr/local/java/bin/jar" ]; \
    /usr/local/java/bin/java -version; \
    mvn -v; \
    docker --version; \
    docker compose version; \
    kubectl version --client; \
    helm version --short; \
    helm4 version --short; \
    kafka-topics.sh --version; \
    shfmt --version; \
    uv --version; \
    uvx --version; \
    uv python list --all-versions 3.12 | grep -q 'cpython-3.12.16-linux'; \
    command -v ctx7; \
    command -v skills; \
    command -v prettier; \
    command -v renovate; \
    bru --version; \
    command -v mcp-inspector; \
    pi --version; \
    pi --version | grep -F "${PI_VERSION}"

# Global git hook must exist before install-tooling-user.sh sets core.hooksPath.
COPY --chown=agent:agent files/home/.config/git/hooks/commit-msg /home/agent/.config/git/hooks/commit-msg

# Agent-user tooling (skills, git hook, repsy docs) as uid 1000 / `agent`.
RUN runuser -u agent -- env HOME=/home/agent bash /tmp/kit/install-tooling-user.sh

# Pi lazy-downloads `fd` (and `rg`) into ~/.pi/agent/bin on first run when they
# are missing. Bake both so a fresh sandbox is ready without a runtime download.
# Ubuntu's fd package installs the binary as `fdfind`; Pi looks for `fd`.
RUN apt-get update \
 && apt-get install -y --no-install-recommends fd-find ripgrep \
 && ln -sf /usr/bin/fdfind /usr/local/bin/fd \
 && rm -rf /var/lib/apt/lists/* \
 && fd --version \
 && rg --version

# Runtime startup scripts (lifecycle@1 startup in pi-agent.yaml), the Pi agent
# configuration (settings + MCP gateway) and the MCP read-only guard extension.
# Kept after the tooling layers so edits here do not invalidate the heavy build cache.
COPY --chown=agent:agent files/home/.local/bin/pi-startup-ca.sh /home/agent/.local/bin/pi-startup-ca.sh
COPY --chown=agent:agent files/home/.local/bin/pi-startup-maven.sh /home/agent/.local/bin/pi-startup-maven.sh
COPY --chown=agent:agent files/home/.local/bin/mcp-check.sh /home/agent/.local/bin/mcp-check.sh
COPY --chown=agent:agent files/home/.pi/agent/ /home/agent/.pi/agent/
COPY --chown=agent:agent files/home/sbx-cli.md files/home/stackexchange-api.md \
    files/home/stackexchange-api-detail.md /home/agent/
# sbx MCP curation proxy (#378): runtime policy + proxy + start helper + wrapper.
RUN mkdir -p /home/agent/.config/sandbox-kit && chown agent:agent /home/agent/.config/sandbox-kit
COPY --chown=agent:agent files/home/.config/sandbox-kit/mcp-policy.json /home/agent/.config/sandbox-kit/mcp-policy.json
COPY --chown=agent:agent files/home/.local/bin/sbx-mcp-curator.mjs /home/agent/.local/bin/sbx-mcp-curator.mjs
COPY --chown=agent:agent files/home/.local/bin/sbx-mcp-curator-start.sh /home/agent/.local/bin/sbx-mcp-curator-start.sh
COPY files/home/.local/bin/pi-entrypoint.sh /usr/local/bin/pi-entrypoint
RUN chmod +x /home/agent/.local/bin/pi-startup-*.sh /home/agent/.local/bin/mcp-check.sh /usr/local/bin/pi-entrypoint

RUN rm -rf /tmp/kit

# Same runtime environment as the other kit images.
ENV JAVA_HOME=/usr/local/java
ENV npm_config_bin_links=false

USER agent

# The entrypoint starts the curated MCP proxy (#378), then launches Pi.
ENTRYPOINT ["pi-entrypoint"]
CMD []
