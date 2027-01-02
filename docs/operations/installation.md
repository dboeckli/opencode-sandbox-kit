# Installation


Setup for the opencode-sandbox-kit (OpenCode / OpenCode 2 / Claude Code / Mammouth Code / Mistral Vibe / Pi in Docker sandboxes).
Related docs: [prerequisites.md](prerequisites.md), [auth-secrets.md](auth-secrets.md), [development.md](development.md), [testing.md](testing.md).

## 1. Prerequisites (Windows host)

| Prerequisite | Description | Required for |
|---------------|--------------|--------------|
| **Docker Desktop** (Windows) | Running Docker daemon — natively **or** Ubuntu WSL setup (runtime environment: **Ubuntu 26.04**) | Sandbox execution |
| **`sbx` CLI** | Docker Sandbox CLI, `sbx` in PATH — installation: <https://docs.docker.com/sandboxes-cli/install/> | Create / manage sandboxes |
| **KVM access (WSL2)** | Access to `/dev/kvm` for the microVM (nerdbox) | Start sandbox VM |
| **IntelliJ IDEA** | MCP server (integrated since 2025.2) on the dynamic host port; current port and details: [intellij-mcp-port.md](mcp/intellij-mcp-port.md) | IntelliJ MCP (optional) |
| **API keys / secrets** | Global secrets managed by the proxy — never stored in the sandbox filesystem | Depending on the agent (see section 5) |

> **WSL as an alternative:** The default is Windows PowerShell + Docker Desktop. However, the kit also runs from an
> **Ubuntu WSL setup** (runtime environment there: **Ubuntu 26.04**). `sbx run` / `sbx exec`
> and the IntelliJ MCP integration via the sbx MCP Gateway work there the same way — including
> secret injection (gh/ctx7) and network allow list.

### Updating the `sbx` CLI (winget)

The sbx version is pinned in the repo (`.github/workflows/validate.yml` → `SBX_VERSION`, via Renovate).
To update on the Windows host:

```powershell
winget list Docker.sbx            # check installed version
winget upgrade Docker.sbx         # upgrade to the latest version
winget upgrade -h Docker.sbx      # silent (no UI)
```

If `winget upgrade` finds nothing (package not listed as updatable):

```powershell
winget install --id Docker.sbx -e --accept-source-agreements
```

Then open a new shell and check `sbx version`. `local-test-kits.py --validate-only` warns if the
installed sbx is older than the repo pin; after a version jump also regenerate `sbx-cli.md`:
`python local-test/regenerate-sbx-doc.py v<version>`.

### Clipboard (copy/paste)

Sandbox → host **text copy** is opt-in since sbx **v0.51** (`clipboard.textCopy`, default `false`). Without opt-in,
the `wl-copy` shim injected by `sbx` returns HTTP 403 — Pi then misleadingly reports
`Clipboard unavailable: install 'wl-clipboard' ('wl-copy') or check Wayland access`, and OpenCode also does not copy (without an OSC-52-capable terminal). Text **paste** (host → sandbox) needs no setting.

```powershell
sbx settings set clipboard.textCopy true      # Sandbox → host clipboard
sbx settings set clipboard.imagePaste true    # optional: images/screenshots via Ctrl+V
```

Applies immediately to running sandboxes (no recreate). Verification: `sbx settings get clipboard.textCopy` → `true`,
in the sandbox `printf test | wl-copy` → exit 0. Details: [`docs/operations/troubleshooting.md`](troubleshooting.md).

## 2. Configure Docker Desktop

> **Docker CLI in the sandbox:** Docker CLI, Compose and Buildx come from the base image (`docker.io/sbx/shell-docker-image`); the kit does not install them separately. Every sandbox has an
> **isolated Docker daemon** in its own microVM (nerdbox) — no host socket mount needed, Docker commands
> work directly. The Docker socket can only be mounted when **creating** the sandbox, not afterwards.

1. **Host Docker access** (optional) via a **local Docker MCP server** — no open `2375` port:
   install `uvx` and register the server on the host
   (`sbx mcp add docker --command (Get-Command uvx).Source --args "--from,mcp-server-docker-dboeckli==<pin>,mcp-server-docker"`), then start the sandbox with `--static-mcp idea,k8s,docker`.
   Details: [`docs/operations/mcp/docker-mcp-server.md`](mcp/docker-mcp-server.md) (Issue
   #165). Without this step, the sandbox only has
   its **isolated Docker daemon** (own microVM) — host containers are then not visible.
2. **Kubernetes** (optional): Docker Desktop → **Settings → Kubernetes → "Enable Kubernetes"**. Access from the
   sandbox via the host-side Kubernetes MCP server (`docs/operations/mcp/kubernetes-mcp-server.md`, Issue
   #40) — `sbx mcp add k8s …`, then
   `--static-mcp idea,k8s,docker`. **No** kubeconfig mount and **no** open `2375` port needed anymore.

## 3. Enable the IntelliJ MCP server and register the gateway

For the agent to use the IntelliJ MCP tools, the IDE must run as an
MCP server on the Windows host:

1. Install **IntelliJ IDEA 2025.2 or newer** — since 2025.2, an MCP server is integrated in the IDE
   (version 2026.2.1 offers Streamable HTTP under `/stream` and classic SSE under `/sse`).
2. **Enable the MCP Server plugin**: The plugin is bundled and enabled by default. If
   the IntelliJ MCP tools are unavailable, check the plugin status under **Settings → Plugins**
   (`MCP Server` must be enabled).
3. **Determine the current MCP port** — the port is **not fixed** and can change on every start/update
   (current/observed values: [intellij-mcp-port.md](mcp/intellij-mcp-port.md)). The IDE shows the port actually in use under
   **Settings → Tools → MCP Server** → client config "Copy Config" (stream URL
   `http://127.0.0.1:<port>/stream`). Optionally verify on the host which port is actually listening:
   ```powershell
   Get-NetTCPConnection -State Listen | Where-Object { $_.LocalPort -ge 64000 } | Select-Object LocalPort,OwningProcess | Sort-Object LocalPort
   ```
   Expected: the port shown under **Settings → Tools → MCP Server**, with `OwningProcess` = PID of the running `idea64`. If a different port appears after restarting
   IDEA/machine, adjust `<port>` below accordingly.
4. **Firewall:** normally no Windows firewall allowance is needed — the gateway connects host-side via `localhost` (Issue #163); add an exception only if your host setup blocks loopback.
5. **Disable Router-only mode for non-ACP clients** (Issue #95): The IntelliJ MCP server can mark tools
    as *router-only* under **Settings → Tools → MCP Server**. If **Router-only mode** is set to
    **"All agents"**, the server hides all marked tools from the sbx MCP Gateway — the agent
    then sees **no** `mcp-gateway_*` tools (only the gateway meta tools `code-mode`/`execute_tool`/`mcp-exec`).
    Fix: set the selection to **"ACP agents only"** (router-only then applies only to ACP-native agents; the
    sbx gateway client receives the tools directly). After changing this, **recreate** the sandbox so the
    gateway establishes a fresh connection (see step 3). Verification: `tools/list` in the sandbox
    then directly contains `git_status`, `search_symbol`, `get_symbol_info`, ….

**Gateway registration (Issue #57, documented approach):** The kit no longer configures IntelliJ MCP **directly**
in the agent configs. Instead, the server is registered once on the host and delivered into the sandbox via the
**sbx MCP Gateway**:

```powershell
# 0. Run step 3 first: determine the current port (Settings → Tools → MCP Server).
# 1. Register (endpoint /stream = Streamable HTTP; --skip-ssrf-check because loopback host; <port> = determined port)
sbx mcp add idea --url http://localhost:<port>/stream --skip-ssrf-check   # current port: see mcp/intellij-mcp-port.md

# 2. Verification (port must match the one determined in step 3)
sbx mcp ls          # expected: idea   remote   ✓ ready
sbx mcp inspect idea # expected: URL http://localhost:<port>/stream, Transport: streamable-http

# 3. Create sandbox with --static-mcp idea (or afterwards sbx mcp load idea --sandbox <name>)
sbx run ./opencode-v3-agent/ `
    --skills=off `
    --static-mcp idea
```

> For **OpenCode 2**, similarly `sbx run ./opencode2-v3-agent/ ...` or
> `sbx run docker.io/domboeckli/sbx-opencode2:latest ...` (separate image line, Issue #266).

> **Why not `/sse`?** For remote servers, the sbx MCP Gateway speaks Streamable HTTP (POST `initialize`).
> `/sse` is classic SSE → `Method Not Allowed` (405). The IntelliJ server offers both transports;
> for the gateway, `/stream` is the correct endpoint.

> Optional (e.g. for additional MCP servers in the kit): under **Settings → Tools → MCP Server**, register the SSE URL
> `http://127.0.0.1:<port>/sse` as a server. This is not necessary for kit usage.

> **Port is dynamic — can change on EVERY start (IDEA 2026.2.x):** The MCP server chooses its port
> **dynamically** at start (JetBrains statement in YouTrack IJPL-248682). This means after an update **or a
> restart of IDEA/machine** a different port may be active — the connection then breaks (again). Before every
> use, therefore: **run step 3** (verify the port in *Settings → Tools → MCP Server*), then
> adjust the registration (`<port>`) — no sandbox allowlist adjustment or sandbox re-creation is needed (Issue #163). Observed values and history:
> [intellij-mcp-port.md](mcp/intellij-mcp-port.md). Permanent solution = open feature request **IJPL-207839** (configurable port) — monitor it.
> Details + analysis: `docs/operations/mcp/intellij-mcp-port.md`.

### Restrict IntelliJ MCP access (canonical: `permissions.yaml`)

The permissions of **all six kits** are generated from the canonical **`permissions.yaml`**
(`tools/mcp-curator/gen-mcp-permissions.py`); the effective `deny` list is in `docs/operations/mcp/permissions-report.md`.
**No** duplication of the tool lists here. Deny-by-default, last matching rule wins:
read-only tools = `allow`, K8s/Docker/IDE write/exec tools = `ask` (Vibe/Pi: `deny`, no prompt),
`configuration_view` = `deny`. `execute_run_configuration` is `ask` everywhere (no run-config restriction).
The agent configs are generated from it: OpenCode/Mammouth `permission`, OpenCode 2 `permissions[]`,
Claude `settings.json`/`settings.kit.json`, Vibe/Pi guard hooks (fail-closed). Drift is checked by
`local-test-kits.py --validate-only`.

> Config and plugins/hooks are loaded at start (no hot reload) — restart opencode/mammouth/claude/vibe after changes.

## 4. Allow kit sources (remote Git kits)

Required once before kits are fetched directly from GitHub (canonical)
(e.g. `sbx run docker.io/domboeckli/sbx-opencode:latest` or `…/sbx-opencode2:latest` — the v3 workloads come from the registry):

```powershell
sbx settings set kit.allowedSources --% "[\"docker.io/\",\"github.com/dboeckli/\"]"
```

## 5. Register secrets

See [Authentication and Secrets](auth-secrets.md) — secret registration, API key consoles, bindings and verification.

## 6. Start sandbox

Sandbox start with published release images: [README Quickstart](../../README.md#quickstart).
Local development builds (`:local` tag, directory builds, run configurations): [development.md](development.md).

Host MCP servers must be registered once before starting (`idea`, `k8s`, `docker`, `browser`): [Host MCP Servers](mcp/README.md); pass them via `--static-mcp idea,k8s,docker,browser`.

## 7. Verification

```powershell
python local-test\local-test-kits.py --validate-only   # Kit validation (all kits) + drift checks
python local-test\local-test-kits.py                   # Full test (OpenCode v3/OpenCode 2/Claude v3/Mammouth/Mistral Vibe/Pi)
```

IntelliJ run configs (alternative): `local-test-kits-validate-only`, `local-test-kits-full` (see `.run/`).

**Check IntelliJ MCP tools** (after step 3.5 router-only change): The sandbox session must expose the
`mcp-gateway_*` tools. Quick test on the host (fresh gateway session):

```powershell
sbx exec <sandbox> bash -c "curl -s -m 10 http://mcp-gateway.docker.internal/mcp -X POST -H 'Content-Type: application/json' -H 'Authorization: Bearer proxy-managed' -d '{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"tools/list\"}' | grep -c git_status"
# expected: 1 (tool is exposed) — if 0, Router-only mode is still set to "All agents"
```

Alternatively, check in the agent session whether tools such as `mcp-gateway_git_status` / `mcp-gateway_search_symbol`
are available. If only `code-mode`/`execute_tool`/`mcp-exec` are visible → repeat the router-only mode change
(Settings → Tools → MCP Server → **"ACP agents only"**) and recreate the sandbox.

## Commands

- Local kit development (`sbx run ./<kit>/`, `:local` images, run configurations): [development.md](development.md).
- Validation, local-test automation and IntelliJ run configurations: [testing.md](testing.md).
- Host MCP server registration (`sbx mcp add idea|k8s|docker|browser`): [Host MCP Servers](mcp/README.md).
- `sbx settings set kit.allowedSources --% "[\"docker.io/\",\"github.com/dboeckli/\"]"` — allow registry/GitHub as kit source (required once before registry images; see step 4).
- `--skills=off` belongs in **every** `sbx run`/`sbx create`: the host shared-skills store is not mounted (trust boundary); kit skills come from `dboeckli/ai-agent-skills`, not the host. Only effective at sandbox creation — recreate existing sandboxes. Docs: https://docs.docker.com/sandboxes-cli/workflows/agent-skills/
- ctx7 is baked into the kit image (`npm install -g ctx7` in the Dockerfile); `npx ctx7 setup --opencode` configures ctx7 for OpenCode only (not part of the kit).
- `npx ctx7 docs /docker/docs <query>` — sbx CLI/sandbox documentation (ctx7 library ID `/docker/docs`; covers commands/flags and manuals incl. the generated CLI reference `data/sbx_cli/*.yaml`, but indexes the docs `main` branch instead of our pin; `/docker/sbx-releases` only has installation/releases). Exact `--help` dumps of the pinned version: `~/sbx-cli.md`.

## Image versions and WSL

- Published release images and start commands: [README Quickstart](../../README.md#quickstart).
- Image tags, CLI pins and registry details: [images.md](images.md).

### Ubuntu-WSL

Use Windows paths in WSL format (`/mnt/c/...`); change into the project (mounted as workspace):

```bash
cd /mnt/c/development/projects/spring-6-reactive
```

Use the same six release-image commands as in the [README Quickstart](../../README.md#quickstart), with bash line continuations (`\`) and WSL paths (`/mnt/c/...`):

```bash
cd /mnt/c/development/projects/spring-6-reactive

sbx run docker.io/domboeckli/sbx-opencode:latest \
    --skills=off \
    --static-mcp idea,k8s,docker,browser \
    . \
    "/mnt/c/development/maven-repo:ro"
```
