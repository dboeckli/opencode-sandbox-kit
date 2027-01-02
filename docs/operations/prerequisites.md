# Prerequisites: Host + Sandbox

All prerequisites for the sandbox kits (OpenCode v3, OpenCode 2, Claude Code v3, Mammouth Code, Mistral Vibe, Pi).
Host = Windows (PowerShell/CMD, default) or Ubuntu WSL; sandbox = Docker microVM that the kit installs.

## Host (Windows / Ubuntu-WSL)

| Prerequisite | Description | Required for |
|---------------|--------------|--------------|
| **Docker Desktop** (Windows) | Running Docker daemon — natively **or** Ubuntu WSL setup (runtime environment there: **Ubuntu 26.04**) | Sandbox execution |
| **`sbx` CLI** | Docker Sandbox CLI, `sbx` in PATH | Create / manage sandboxes |
| **KVM access (WSL2)** | Access to `/dev/kvm` for the microVM (nerdbox) | Start sandbox VM |
| **IntelliJ IDEA** | MCP server (integrated since 2025.2) on `127.0.0.1:64615` (port 64615 since IDEA 2026.2.2, previously 64342); one-time `sbx mcp add idea --url http://localhost:64615/stream --skip-ssrf-check` (gateway path, Issue #57). The sandbox reaches the server **only** via the gateway — direct host ports are not allow-listed (Issue #163) | IntelliJ MCP (optional) |
| **Kubernetes MCP server** | Host-side MCP server (`containers/kubernetes-mcp-server`, native Windows binary via `local-scripts/install-kubernetes-mcp-server.ps1`) + `sbx mcp add k8s …`; details: `docs/operations/mcp/kubernetes-mcp-server.md` (Issue #40) | Kubernetes MCP (optional) |
| **Docker MCP server** | Local Docker MCP server via `uv`/`uvx` (PyPI wheel `mcp-server-docker-dboeckli==<pin>`, since 0.8.0 all tools with `docker_` prefix, incl. Docker/Buildx introspection `docker_buildx_*`/`docker_system_*`/`docker_image_*`/`docker_container_inspect`/`docker_container_health`/`docker_container_stats`/`docker_network_inspect`/`docker_volume_inspect`/`docker_events_list`, since 0.13.0 the health tool `docker_status`, since 0.14.0 `docker_container_exec`/`docker_buildx_build`/prune tools, since 0.15.0 Compose introspection `docker_compose_ps`/`_config`/`_logs`, since 0.16.0 Compose lifecycle `docker_compose_up`/`_down`/`_pull`, `docker_network_*`/`docker_image_tag`/`docker_container_commit`/`_pause`/`_unpause`, since 0.17.0 Buildx lifecycle `docker_buildx_create`/`_use`/`_rm`; 60 tools / 26 read-only / 44 without destructive) + `sbx mcp add docker …` (absolute `uvx` path); details: `docs/operations/mcp/docker-mcp-server.md` (Issue #165/#250/#286/#303) | Host Docker MCP (optional) |
| **API keys / secrets** | Global secrets managed by the proxy — never stored in the sandbox filesystem | Depending on the agent (see below) |

### Clipboard (copy/paste)

Sandbox → host **text copy** is opt-in since sbx **v0.51** (`clipboard.textCopy`, default `false`); without opt-in,
the clipboard shim injected by `sbx` (`wl-copy`/`xclip`/`xsel` → `sbx-clipboard-write`) responds with HTTP 403.
Text **paste** (host → sandbox) needs no setting (handled terminal-side); image paste (`Ctrl+V` for
screenshots) needs `clipboard.imagePaste`.

```powershell
sbx settings set clipboard.textCopy true      # Sandbox → host clipboard (Pi/OpenCode copy)
sbx settings set clipboard.imagePaste true    # optional: paste images/screenshots
```

The settings apply immediately to running sandboxes (no recreate). Verification: `sbx settings get clipboard.textCopy`
→ `true`, in the sandbox `printf test | wl-copy` → exit 0. Symptoms/error messages: `docs/operations/troubleshooting.md`.

### Register secrets (`sbx secret set <service>`)

| Service | Agent | Key source |
|---------|-------|-----------|
| `github` | all | GitHub PAT (name `opencode-sandbox-kit-github-token`), scopes `read:org`, `read:packages`, `read:project`, `read:user` |
| `github-maven` | all | Classic PAT (only scope `read:packages`) for GitHub Packages Maven — `https://github.com/settings/tokens` |
| `anthropic` | Claude | https://console.anthropic.com — interactive, `-f` to overwrite |
| `mammouth` | Mammouth | https://mammouth.ai/app/account/settings/api |
| `deepseek` | Pi (default), OpenCode, Mammouth | DeepSeek (`DEEPSEEK_API_KEY`, `api.deepseek.com`) — https://platform.deepseek.com/api_keys |
| `mistral` | Mistral Vibe, OpenCode, Mammouth, Pi | Built-in service (`MISTRAL_API_KEY`, `api.mistral.ai`) — https://console.mistral.ai/ |
| `zai` | OpenCode, Mammouth, Mistral Vibe, Pi | Z.AI (GLM, OpenAI-compatible provider) — https://z.ai/manage-apikey/apikey-list |
| `context7` | all | https://context7.com/dashboard |
| `openrouter` | OpenCode, Pi | Kit-declared service (`OPENROUTER_API_KEY`, `openrouter.ai`); declared in the OpenCode/Pi v3 kit |
| `google` | OpenCode, Pi | https://aistudio.google.com/apikey (kit-declared service; Pi: `GEMINI_API_KEY`) |
| `stackoverflow` | all | https://stackapps.com/applications (fallback source) |
| `sonarcloud` | all | SonarCloud API token (Web API) — https://sonarcloud.io/account/security |
| `sonatype` | all | Sonatype Central Portal user token (Base64 `username:password`) — https://central.sonatype.com/account |

## Sandbox (baked into the kit image)

Source of truth: `opencode-v3-agent/files/home/.local/bin/install-tooling.sh` + `install-tooling-user.sh`
(identical copies in all kits; drift check via `local-test-kits.py --validate-only`).
Tool table: [tooling.md](tooling.md).

### Root tooling (`install-tooling.sh`, setup install)

| Tool | Path |
|------|------|
| Node.js | `/opt/node`, symlinks `/usr/local/bin/{node,npm,npx,corepack}` (npm CLIs such as renovate ≥43) |
| Liberica JDK | `/usr/local/java` (`JAVA_HOME`) — all kits; all JDK binaries via symlink in `/usr/local/bin` |
| Apache Maven | `/opt/maven`, symlink `/usr/local/bin/mvn` |
| uv (incl. `uvx`) | `/usr/local/bin/{uv,uvx}` (kit tooling; replaces base uv, Issue #284) |
| Docker CLI | from the base image (`docker.io/sbx/shell-docker-image (pinned)`, all kits; isolated daemon in the sandbox VM) |
| Docker Compose (plugin, Renovate) | `/usr/local/lib/docker/cli-plugins/docker-compose` |
| kubectl | `/usr/local/bin/kubectl` |
| Helm | `/usr/local/bin/helm` (+ `helm4` symlink) |
| Apache Kafka CLI (Scala 2.13) | `/opt/kafka` + `kafka-*.sh` wrappers in `/usr/local/bin` |
| shfmt | `/usr/local/bin/shfmt` |
| ctx7 | npm global (`/usr/local/share/npm-global/bin`) |
| skills | npm global (vercel-labs) |
| prettier | npm global |
| renovate | npm global |
| Bruno CLI (`bru`) | npm global (`@usebruno/cli`, pinned; Renovate) |
| MCP Inspector CLI (`mcp-inspector`, `mcpdo`) | npm global (`@modelcontextprotocol/inspector`, pinned; Renovate) |
| jq, python3, pip, python3-yaml | apt |

> Concrete versions are deliberately not duplicated — SSOT: `*_VER` in `*/files/home/.local/bin/install-tooling.sh` or Dockerfile `ARG` (maintained by Renovate).

> **opencode-v3/opencode2-v3/claude-v3/mammouth/mistral-vibe/pi (Issue #254/#266):** All six are based on `docker.io/sbx/shell-docker-image` (pinned by dated tag + digest; Renovate; canonical pin: [Images and Versions](images.md)) —
> Docker CLI, Compose and Buildx come from the base image; Node (the installer skips the download if the
> base image already ships Node >= 24), Liberica JDK, Maven, uv (incl. `uvx`, Issue #284), etc. are still installed
> by `install-tooling.sh` (as in all kits).

### Agent user tooling (`install-tooling-user.sh`, user 1000)

| Tool | Target |
|------|--------|
| skills bundle | `~/.agents/skills/` (dboeckli: camel-matrix, cc-best-practices, cron-schedule-planner, project-references, skill-best-practices; Matt-Pocock: entire repo, pinned to `v1.3.2` — 38 skills, incl. grilling/grill-me/grill-with-docs, tdd, diagnosing-bugs, code-review) |
| Claude statusline | `~/.claude/statusline.sh` |
| Repsy docs (offline) | `~/docs/repsy-docs/` (shallow clone of `github.com/repsyio/repsy-docs`) |

### Agent-specific

| Agent | Additionally installed | Configuration |
|-------|-----------------------|---------------|
| OpenCode v3 | v3 workload (`opencode-v3-agent/`, image `sbx-opencode`; base `docker.io/sbx/shell-docker-image (pinned)`, OpenCode CLI via npm `opencode-ai` pinned to 1.x) | `~/.config/opencode/opencode.jsonc` + `AGENTS.md` + plugins |
| OpenCode 2 | v3 workload (`opencode2-v3-agent/`, image `sbx-opencode2`; base `docker.io/sbx/shell-docker-image (pinned)`, `@opencode/cli` pinned to 2.x; V2 plugin API) | `~/.config/opencode/opencode.jsonc` + `cli.json` + `AGENTS.md` + V2 plugins |
| Claude Code v3 | v3 workload (`claude-v3-agent/`, image `sbx-claude`; base `docker.io/sbx/shell-docker-image (pinned)`, Claude CLI via npm `@anthropic-ai/claude-code` pinned); managed settings + `claude-entrypoint` (settings/gateway merge) | `~/.claude/settings.json` + `CLAUDE.md` + `~/.claude.json` (MCP gateway) |
| Mammouth Code | v3 workload (`mammouth-agent/mammouth-agent.yaml`); image `sbx-mammouth` with CLI + tooling | `~/.config/mammouth/opencode.jsonc` + `AGENTS.md` |
| Mistral Vibe | v3 workload image (`uv tool install mistral-vibe==<pin>`, `docker.io/domboeckli/sbx-mistral-vibe:<pin>`) | `~/.vibe/config.toml` (MCP gateway) + `~/.vibe/hooks.toml` (read-only guard) + `~/.vibe/AGENTS.md` |
| Pi | v3 workload image (`docker.io/sbx/shell-docker-image (pinned)` base + kit tooling + `@earendil-works/pi-coding-agent`, `docker.io/domboeckli/sbx-pi-agent:<pin>`; no OpenCode in the image) | `~/.pi/agent/settings.json` + `mcp.json` (MCP gateway) + `extensions/mcp-guard.ts` (read-only guard, shared allow list) + `AGENTS.md` |

## Network (sandbox, deny-by-default)

Only hosts from `network-policy@1` in the respective v3 descriptor (OpenCode v3/OpenCode 2/Claude v3/Mammouth/Mistral Vibe/Pi) are reachable.
The allowlist is in the descriptor (`permissions.network.allow`); `network-policy.md` in the `files/home/` copies is generated from it (`tools/gen-network-policy-md.py`). Enforced by the
sandbox proxy (`mcp-gateway`), which also handles `proxy-managed` credential injection.

## Verification

- Host validation: `python local-test/local-test-kits.py --validate-only` (or IntelliJ config `local-test-kits-validate-only`)
- Full test: `python local-test/local-test-kits.py` (all 6 scenarios)
- Runtime checks: `bash ~/.config/sandbox-kit/run-checks.sh` → `[startup-checks] ...` (all kits incl. Pi; Pi has no automatic hook — see [startup-checks.md](startup-checks.md))
