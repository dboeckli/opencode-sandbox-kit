# Tooling

## Repsy documentation

The Repsy docs (Maven/Helm/NuGet/Npm/PyPI/Cargo/Docker on `repo.repsy.io`) are
**not available in Context7**. They are published at https://docs.repsy.io/; the host is in the
network allowlist of every kit descriptor (`docs.repsy.io`). Look them up with `websearch`.


## Tools installed by the kit

> The tooling installation is deduplicated across all kit specs: for the
> **heavy tools**, the image build runs `install-tooling.sh <tool>` during the Dockerfile `RUN`
> (`node|shfmt|uv|jdk|maven|kubectl|helm|kafka`), logging each tool (`phase=<tool> start/done`).
> npm packages are inline in the Dockerfiles (`npm_config_bin_links=true npm install -g ctx7` etc.);
> apt packages come from `install-apt-packages.sh`. The scripts
> exist as identical copies in the kits' `files/home/.local/bin/` bundles (no separate
> canonical directory). Make **version changes**
> (Node.js, JDK, Maven, Docker, Compose, Helm, Kafka, shfmt, uv) in one kit copy, then keep the others identical
> (`opencode-v3-agent/files/home/.local/bin/`, `mammouth-agent/files/home/.local/bin/`, `mistral-vibe-agent/files/home/.local/bin/`) → the validate-only run
> (`local-test-kits-validate-only`) fails on drift.

| Tool | Source | Installed at / notes |
|------|--------|----------------------|
| Node.js | nodejs.org | `/opt/node`, symlinks `/usr/local/bin/{node,npm,npx,corepack}` (npm CLIs such as renovate ≥43) |
| Liberica JDK | GitHub Releases (bell-sw) — all kits | `/usr/local/java` (`JAVA_HOME`); all JDK binaries (`java`, `javac`, `jar`, `javadoc`, `jshell`, `keytool`, …) via symlink in `/usr/local/bin` |
| Apache Maven | dlcdn.apache.org (fallback archive.apache.org) | `/opt/maven`, symlink `/usr/local/bin/mvn` |
| uv (incl. `uvx`) | GitHub Releases (astral-sh/uv) — kit install, replaces the base uv (Issue #284) | `/usr/local/bin/{uv,uvx}` |
| Docker CLI | base image (`docker.io/sbx/shell-docker-image`, all kits; Issue #254) | from the base image (isolated daemon in the sandbox VM) |
| Docker Compose (plugin, Renovate) | base image | `/usr/local/lib/docker/cli-plugins/docker-compose` |
| kubectl | dl.k8s.io | `/usr/local/bin/kubectl` |
| Helm | get.helm.sh | `/usr/local/bin/helm` (+ `helm4` symlink; see Helm 4 note) |
| Apache Kafka CLI (Scala 2.13) | dlcdn.apache.org (fallback archive.apache.org) | `/opt/kafka` + `kafka-*.sh` wrappers in `/usr/local/bin` |
| shfmt | GitHub Releases (mvdan/sh) | `/usr/local/bin/shfmt` |
| ctx7 | npm | npm global (`/usr/local/share/npm-global/bin`) |
| skills | npm (vercel-labs) | npm global |
| prettier | npm | npm global |
| renovate | npm | npm global |
| Bruno CLI (`bru`) | npm (`@usebruno/cli`, pinned; Renovate custom manager) | npm global |
| MCP Inspector CLI (`mcp-inspector`) | npm (`@modelcontextprotocol/inspector`, pinned; Renovate custom manager) | npm global |
| MCP connection CLI (`mcpdo`, same npm package; subcommands `connect`/`tools/list`/`tools/call`) | npm (`@modelcontextprotocol/inspector`, pinned; Renovate custom manager) | npm global |
| jq, python3, pip, python3-yaml, libatomic1 | apt (`install-apt-packages.sh`) | system packages |

### Agent user tooling (`install-tooling-user.sh`, user 1000)

| Tool | Target |
|------|--------|
| skills bundle | `~/.agents/skills/` — pinned skill sets and details: [skills.md](skills.md) |
| Claude statusline | `~/.claude/statusline.sh` |

> Versions are deliberately not duplicated here — SSOT: `*_VER` in `*/files/home/.local/bin/install-tooling.sh` or Dockerfile `ARG` (Renovate-maintained).

> **All six v3 kits (Issue #254):** All are based on `docker.io/sbx/shell-docker-image` —
> Docker CLI, Compose, Buildx, Python and Go come from the base image and are **not** newly
> installed. The kit tooling loop installs `node shfmt uv jdk maven kubectl helm kafka` (Node via nodejs.org;
> the installer skips the download if the base image already ships Node >= 24; JDK = Liberica
> as in all kits; uv pinned >= 0.13.8 incl. `uvx`, Issue #284 — the base uv 0.13.4 does not yet know CPython 3.12.16).

> **`npm_config_bin_links`:** The npm install commands run with an explicit prefix
> `npm_config_bin_links=true` (`install-tooling.sh`) so that the global CLIs end up as symlinks in
> `/usr/local/share/npm-global/bin`. At runtime, by contrast, the kit sets
> `ENV npm_config_bin_links=false` (Dockerfile of all v3 images) so that npm calls by the agent do not create
> bin-link side effects. **The variable is thus already set globally — no
> `export npm_config_bin_links=...` is needed before npm or build commands (redundant).**

> **Helm 4:** `helm` and `helm4` both point to Helm 4 (`/usr/local/bin/helm`; `helm4` is a symlink to it). Renovate tracks the version via `HELM_VER`.

> **Apache Kafka CLI:** The Kafka distribution is located at `/opt/kafka`; `install-tooling.sh` creates for each
> `bin/*.sh` a wrapper in `/usr/local/bin` that executes the script by absolute path (the scripts
> resolve their `base_dir` via `$(dirname $0)/..` — a symlink would break that). `dlcdn.apache.org` +
> `archive.apache.org` (fallback for older releases removed from dlcdn) are in the network allowlist.
> The tarball is first downloaded from dlcdn, and on error from `archive.apache.org` (`run_kafka`). Renovate tracks
> `KAFKA_VER` NOT against `org.apache.kafka:kafka_2.13` (Maven), but against the binary distro on dlcdn
> (custom datasource `custom.apache-kafka`, `format: html`) — Maven artifacts are published before the
> tarball is available on the Apache mirrors; a Maven bump to a not-yet-released distro breaks the
> image build (`kafka-topics.sh` missing → fail-closed verify, exit 127). Additionally,
> `local-test-kits.py --validate-only` checks tarball availability (dlcdn OR archive).
