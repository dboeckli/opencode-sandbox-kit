# Kubernetes MCP Server on the Windows Host (PowerShell)

Issue: #40 — Kubernetes access
from the sandbox **without credentials in the sandbox**.

**Decision:** Kubernetes access runs via a **host-side MCP server**
([`containers/kubernetes-mcp-server`](https://github.com/containers/kubernetes-mcp-server),
Go, actively maintained) in **stdio mode**, which the **sbx MCP Gateway** starts on the host
(`sbx mcp add --command`). The sandbox communicates exclusively via MCP with the gateway; the
host `kubeconfig` (client certificate/key) never leaves the host process. The server runs in full scope
(`read_only = false`, see config below); the kit permission whitelist limits the agent's tool calls (sections 4/5).

```
Sandbox ── MCP ──▶ sbx MCP Gateway (Host) ── stdio ──▶ kubernetes-mcp-server (Host, sbx-gestartet)
                                                              │ kubeconfig (Host)
                                                              ▼
                                                      kube-apiserver (Docker Desktop)
```

> All commands run in **PowerShell on the Windows host** (not in the sandbox).
> There is **no** open port and **no** manual start — sbx starts/stops the
> stdio process itself.

> [!WARNING]
> **Operating against production clusters is a no-go.** The default config omits
> `denied_resources` for `Secret` — otherwise the `helm` toolset does not work (Helm stores
> releases as Secrets). As a result, the generic tools (`resources_get`/`resources_list`)
> **can read Kubernetes Secrets in full** (`.`-`data`, base64). For production, either do not use this
> MCP server or enable the `denied_resources` block documented below
> (then `helm_list`/`helm_get`/`helm_status` are gone). Details: **Security** section.

## Prerequisites

- Docker Desktop with **Kubernetes** enabled; kubeconfig at `%USERPROFILE%\.kube\config`.
- `sbx` CLI available on the host (sandbox kit).
- The Kubernetes context is read from the host kubeconfig (Docker Desktop uses client cert auth).

## 1. Install server (native Windows binary)

Recommended via the host script in the repo (idempotent, detects the architecture, checks the version):

```powershell
# from the repo root
.\local-scripts\install-kubernetes-mcp-server.ps1                    # pinned version (Renovate-tracked; PATH is set)
# or explicitly:
.\local-scripts\install-kubernetes-mcp-server.ps1 -Version vX.Y.Z
# always the current release version:
.\local-scripts\install-kubernetes-mcp-server.ps1 -Version latest
# without PATH entry:
.\local-scripts\install-kubernetes-mcp-server.ps1 -AddToPath:$false
```

<details><summary>Manual (without script)</summary>

```powershell
$dir = "$env:USERPROFILE\.local\bin"
New-Item -ItemType Directory -Force -Path $dir | Out-Null

# Determine current release version (or pin explicitly)
$ver = (Invoke-RestMethod "https://api.github.com/repos/containers/kubernetes-mcp-server/releases/latest").tag_name

$url = "https://github.com/containers/kubernetes-mcp-server/releases/download/$ver/kubernetes-mcp-server-windows-amd64.exe"
Invoke-WebRequest -Uri $url -OutFile "$dir\kubernetes-mcp-server.exe"
Unblock-File "$dir\kubernetes-mcp-server.exe"
& "$dir\kubernetes-mcp-server.exe" --version
```

Optionally permanently add to PATH (new shells):

```powershell
[Environment]::SetEnvironmentVariable(
  "Path",
  "$dir;" + [Environment]::GetEnvironmentVariable("Path", "User"),
  "User")
```

</details>

## 2. Create configuration (`config.toml`, stdio)

Recommended via the host script (writes the TOML as UTF-8 without BOM; **fails if no installation is present**):

```powershell
.\local-scripts\configure-kubernetes-mcp-server.ps1
# Default: full scope (read-write, toolsets core,config,helm)
# Additional toolsets (only with installed backend): -Toolsets core,config,helm,kubevirt or ...,kiali
# Restrict: -ReadOnly:$true -Toolsets core,config -Force
```

<details><summary>Manual (without script)</summary>

```powershell
$cfgDir = "$env:USERPROFILE\.config\kubernetes-mcp-server"
New-Item -ItemType Directory -Force -Path $cfgDir | Out-Null

# Windows path with forward slashes (Go accepts this)
$kubeconfig = (Resolve-Path "$env:USERPROFILE\.kube\config").Path -replace '\\', '/'

$toml = @"
# --- Scope: read_only = false = full scope (read-write/exec) ---
read_only = false

# --- Toolsets (default: only backends running on the dev cluster) ---
toolsets = ["core", "config", "helm"]

# --- Cluster access from the host kubeconfig ---
kubeconfig = "$kubeconfig"
cluster_provider_strategy = "kubeconfig"

# --- Logging: stdout is reserved for the MCP protocol in stdio mode ---
log_file = "stderr"
log_level = 2

# ============================================================================
# WARNING - DEVELOPMENT / NON-PRODUCTION ONLY
# No `denied_resources` entry: the generic tools (resources_get/resources_list)
# can read Kubernetes Secrets IN FULL (base64 .data). Required by the helm
# toolset, because Helm stores releases as Secrets.
# NEVER point this configuration at a production cluster.
# For production, re-enable the block below (helm tools stop working):
# ============================================================================
# [[denied_resources]]
# group = ""
# version = "v1"
# kind = "Secret"
"@

# Write UTF-8 WITHOUT BOM (TOML parser does not like BOM)
[System.IO.File]::WriteAllText("$cfgDir\config.toml", $toml)
Get-Content "$cfgDir\config.toml"
```

> **Important:** In stdio mode, do **not** set `port`/`bind_address`/`metrics_port` — otherwise
> the server runs as HTTP and does not speak stdio.

</details>

## 3. Register with the sbx MCP Gateway (starts the server)

`--command` + `--args` register the server as a **host-local stdio server**; sbx starts the
process itself and proxies it into the sandbox.

```powershell
sbx mcp add k8s `
  --command "$env:USERPROFILE\.local\bin\kubernetes-mcp-server.exe" `
  --args "--config,$env:USERPROFILE\.config\kubernetes-mcp-server\config.toml"

sbx mcp ls
```

> `--args` is a **comma-separated** list (here: `--config` + path). PowerShell automatically
> resolves `$env:USERPROFILE` to the user profile — no `<user>` placeholder needed. The
> configure script outputs the ready-made command (with resolved path) at the end.

### Converting an existing registration

Applies e.g. when switching to a new version or when the command/path is no longer correct (without
absolute `.exe` path, old `MCP_CONFIG_PATH` shim, moved binary/`config.toml`).

Remove the old registration (prevents the gateway from restarting the process):

```powershell
sbx mcp rm k8s
```

Stop the running server — Windows locks the `.exe`, otherwise replacing it during install fails:

```powershell
Get-Process kubernetes-mcp-server -ErrorAction SilentlyContinue | Stop-Process -Force
```

Install the pinned/current binary and check the version (update to the Renovate pin; without
stopping the process, the script aborts with "binary cannot be replaced while in use"):

```powershell
.\local-scripts\install-kubernetes-mcp-server.ps1
& "$env:USERPROFILE\.local\bin\kubernetes-mcp-server.exe" --version
```

Re-register with the current command (absolute `.exe` path + `--config`):

```powershell
sbx mcp add k8s `
  --command "$env:USERPROFILE\.local\bin\kubernetes-mcp-server.exe" `
  --args "--config,$env:USERPROFILE\.config\kubernetes-mcp-server\config.toml"
```

Verify the registration and load it into the running sandbox (the `--static-mcp` set is fixed at
creation) or recreate the sandbox:

```powershell
sbx mcp ls
sbx mcp inspect k8s
sbx mcp load k8s --sandbox <name>
```

## 4. Use in the sandbox

Pass it as a static MCP server when creating the sandbox (alongside the IntelliJ MCP):

```powershell
sbx run ./opencode-v3-agent/ `
    --skills=off `
    --static-mcp idea,k8s
```

`--static-mcp` takes a **comma-separated list** (`idea,k8s`); alternatively repeated
(`--static-mcp idea --static-mcp k8s`) or mixed — all forms accumulate. To load into a
**running** sandbox: `sbx mcp load k8s --sandbox <name>`.

Complete start example with host Maven cache (issue #87) — the `.kube:ro` mount is omitted;
the MCP server reads the host kubeconfig:

```powershell
sbx run ./opencode-v3-agent/ `
    --skills=off `
    --static-mcp idea,k8s `
    . `
    "C:\development\maven-repo:ro"
```

In the sandbox the tools appear as `mcp-gateway_*` (e.g. `mcp-gateway_pods_list`,
`mcp-gateway_resources_get`, `mcp-gateway_helm_list`). Example prompts: "List all pods in
the default namespace", "Show the logs of pod X", "Which Helm releases are running?".

> **Health check:** `~/.local/bin/mcp-check.sh` performs an MCP handshake against the sbx gateway
> (`initialize` → `notifications/initialized` → `tools/list`) and reports `mcp-gateway:OK`
> (gateway reachable), `mcp-idea:OK` (IntelliJ tools present) and `mcp-k8s:OK`
> (read-only k8s tools present, detected by `pods_list`). It runs in the startup check
> (`run-checks.sh`) and in the TUI sidebar block "MCP & Host Systems" (`check-infra.sh`, every 10s),
> together with `mcp-docker` (local Docker MCP server, detected by `docker_list_containers`; issue #165).
> It replaces the earlier `kubectl get nodes` check, which no longer works without a kubeconfig in the sandbox.

> **Full scope (server):** `read_only = false` + default toolsets (`core`, `config`, `helm`)
> — the server also offers write/exec tools (`pods_delete`, `helm_install`, `pods_run`, …). The
> **sandbox whitelist** (section 5) governs what the agent may call of these: the documented
> read-only tools are `allow`, the remaining K8s tools are **`ask`** in OpenCode v3/OpenCode 2/Mammouth/Claude Code (on-the-fly approval
> per call), and hard `deny` in Vibe/Pi (no `ask` prompt). Full write rights without confirmation would
> only be available to a client that uses the server directly (without the sandbox whitelist).
>
> [!WARNING]
> **Secrets are NOT locked out.** This is necessary for `helm_list`/`helm_get`/`helm_status`
> (Helm stores releases as Secrets: `sh.helm.release.v1.*`), but means that
> `resources_get` with `kind=Secret` **can read every Secret incl. `.data` (base64)**.
> **A no-go against production clusters** — especially because the sandbox is not supposed to
> hold credentials and the agent ingests the values into its context. For production, enable the
> `denied_resources` block in the config and do without the `helm` toolset.

## 5. Sandbox permission whitelist (Kit)

The kit whitelist is **deny-by-default**. **`permissions.yaml` is canonical** (generated via
`tools/mcp-curator/gen-mcp-permissions.py`; effective `deny` list in `docs/operations/mcp/permissions-report.md`) — the
tool lists are deliberately **not** duplicated here. In short: K8s read-only tools = `allow`, the remaining
K8s tools = `ask` (OpenCode/Mammouth/OpenCode 2/Claude; Vibe/Pi: `deny`, no prompt). Prerequisite is
the full server scope (`read_only = false`) — otherwise the tools do not exist at all. The TUI block
"MCP & Host Systems" additionally shows per server `allow/ask/Total` (`mcp-tool-counts.py`).

> **Mistral Vibe / Pi:** no `ask` possible (Vibe: `--agent auto-approve`, `pre_tool` hook only
> `allow`/`deny`; Pi: `tool_call` guard). There the K8s write/exec tools remain hard `deny`;
> effectively only the `allow` tools are usable. `configuration_view` remains blocked in all agents.

> The whitelist only governs **which tools** the sandbox agent may call — it says nothing
> about the resources read. `resources_get`/`resources_list` are part of the whitelist and
> can therefore read Secrets (since `Secret` is no longer denied server-side). See warning above.

> **`configuration_view` deliberately blocked:** The `config` toolset delivers the host kubeconfig
> incl. client certificate/key as YAML into the sandbox and would undermine the security goal of #40
> (no credentials in the sandbox).

## Upgrade notes (from v0.0.68)

> Verified: existing `config.toml` remains compatible (`read_only`, `toolsets`,
> `kubeconfig`, `cluster_provider_strategy`, `log_file`/`log_level`, `denied_resources`).

- **Config rework (breaking):** Runtime CLI flags (`--port`, `--bind-address`, `--read-only`,
  `--toolsets`, `--kubeconfig`, `--list-output`, `--stateless`, `--log-level`, …) are removed —
  only `--config` and `--config-dir` apply now. The bootstrap env `K8S_MCP_CONFIG_PATH` is now
  called `MCP_CONFIG_PATH` (no shim). Our registration (`--args "--config,…"`) is unaffected.
  **Unknown TOML keys make startup fail** (also on SIGHUP).
- **Pagination:** `resources_list`, `pods_list`, `pods_list_in_namespace`, `pods_top`, `nodes_top`,
  `namespaces_list`, `projects_list`, `events_list` accept `limit` + `continue`; `helm_list` accepts
  `limit` + `offset`. Without `limit`, behavior remains as before (list everything).
- **Memory bounds (default on, reloadable):** `max_backend_response_bytes` 4 MiB,
  `max_result_bytes` 16 MiB, `max_in_flight` 64. Very large objects/logs are now truncated
  or rejected; raise in `config.toml` if needed (`0` = off).
- **MCP Apps:** `apps_enabled = true` provides interactive `ui://` views; OpenCode/Claude Code do not render
  them (text fallback remains) — keep default `false`.
- **New tools:** `vm_console_screenshot` (KubeVirt, read-only; only visible with the `kubevirt` toolset).

### From v0.2.0

> Verified: `config.toml` remains compatible — only toolset defaults/filters were adjusted,
> no required keys renamed. Our script still writes `toolsets = ["core", "config", "helm"]`.

- **Target compatibility filter on by default (default flip):** `experimental_enable_target_compatibility_tool_filters`
  is now called `enable_target_compatibility_tool_filters` and is **`true` by default**. Tools whose
  required API is missing (e.g. `projects_list` outside OpenShift, `pods_top`/`nodes_top` without
  metrics-server) are now **hidden** by default instead of failing on call. Opt-out:
  `enable_target_compatibility_tool_filters = false`. The old `experimental_…` key is still read
  (deprecation warning) — switch to the new key in your own `config.toml`.
- **Kiali reachability:** The Kiali toolset now checks reachability itself and registers
  its tools only then (no separate `experimental_…` flag needed anymore, `[toolset_configs.kiali].url`
  remains optional).
- **Observability toolsets (opt-in, need backend):** New toolsets `observability/alert-management`
  (OpenShift alerts, alert rules), `observability/korrel8r` (correlation of K8s resources with
  logs/metrics/alerts/traces), `observability/logs` (Loki), `observability/metrics` (Prometheus/Alertmanager
  incl. silences), `observability/traces` (Tempo), `observability/otelcol`. Like Kiali/NetObserv/Tekton/KCP,
  useless without an installed backend → **not** in the default toolset.
- **Kit permission for the new toolsets:** Dedicated curation group **`observability`** (`visibility: never`) instead of
  sorted into `k8s`, and set to **`deny`** by rule (we do not need the toolsets). Pattern in group and rules
  identical: `korrel8r_*`, `loki_*`, `tempo_*`, `otelcol_*`, `*alert*`, `*silence*`, `get_label_*`, `get_series`,
  `list_metrics`, `show_timeseries`, `execute_instant_query`, `execute_range_query` (inventory-collision-free;
  `execute_sql_query`/`execute_cross_db_query` remain untouched). Deny rules are **at the end** of the rule list
  (last match wins), so the broad IDE `get_*`/`list_*` allows do not pass through the unprefixed names.
  Effective `deny` ⇒ curation **`never`** (never advertised); the `K8S_PREFIXES` in the generator still assign them
  to the Kubernetes server in the report. They are not yet included in the current gateway inventory
  (`tools/mcp-curator/mcp-tools.json`) because the toolsets are not enabled server-side.
- **Only useful with a backend:** Kiali/NetObserv/Tekton/KCP and the new `observability/*` toolsets are
  registered/unreachable without an installed backend and bloat the tool list — therefore not in the
  default toolset. `kubevirt` is not default for the same reason (no KubeVirt on the dev cluster):
  it adds 7 `vm_*` tools; if needed `-Toolsets core,config,helm,kubevirt`.
- **Tool count:** Due to the default filter (see above) and the new opt-in toolsets, the
  counts shift; the exact number depends on the cluster (`mcp-tool-counts.py` shows it at runtime).

## Operations

| Action | Command |
|--------|--------|
| Update (new version) | Merge Renovate PR for the `-Version` pin in `local-scripts/install-kubernetes-mcp-server.ps1`. Then stop running sandboxes/the sbx-started process (Windows locks the `.exe`) and run `.\local-scripts\install-kubernetes-mcp-server.ps1` (installs the pinned version). Ad hoc: `-Version latest` |
| Check version | `& "$env:USERPROFILE\.local\bin\kubernetes-mcp-server.exe" --version` |
| Change config | `.\local-scripts\configure-kubernetes-mcp-server.ps1 -Force`, then restart the sandbox (sbx restarts the process) |
| Stop running process | `Get-Process kubernetes-mcp-server -ErrorAction SilentlyContinue \| Stop-Process` |
| kubeconfig rotation | Docker Desktop rotates certificates → restart the process (recreate sandbox or `sbx mcp load k8s --sandbox <name>`) |
| Remove registration | `sbx mcp rm k8s` |

### Cluster dependencies of the read-only tools

- `nodes_top`/`pods_top` need the **metrics-server**; on a Docker Desktop cluster without
  metrics-server both respond with `failed to get … top: metrics API is not available`
  (this is not a config error). `nodes_stats_summary` (kubelet summary API) works without
  metrics-server.
- `projects_list` is **OpenShift-only** and fails on plain Kubernetes with
  `no matches for kind "Project"` — use `namespaces_list` on K8s instead.
- `nodes_log` with `query=kubelet` returns only the kubelet directory index on Docker Desktop
  (the kubelet runs there as a host process, no container log) — use concrete log files via
  path query (e.g. `/var/log/...`) or `pods_log` for containers.

## Security (in brief)

- **stdio, no listening port** → the server is not reachable from outside; only the sbx gateway talks to it.
- `read_only = false` + default toolsets (`core`, `config`, `helm`) → the server also offers
  write/exec tools (`pods_delete`, `helm_install`, `resources_delete`, …). The **sandbox whitelist**
  (section 5) only restricts **tool calls by the agent** (read-only = `allow`, remaining K8s tools in
  OpenCode v3/OpenCode 2/Mammouth/Claude Code `ask`, in Vibe/Pi `deny`) — it is **not** a network/sandbox boundary: The
  `mcp-gateway` is directly reachable from the sandbox via `curl` and executes arbitrary tools (issue #229).
  For dev clusters, use `read_only = true` or reduce toolsets to `core,config` as needed.
- kubeconfig/credentials remain **exclusively** in the host process; the sandbox only sees MCP.
  `configuration_view` is blocked in the kit whitelist (would deliver the kubeconfig incl. client cert/key).
- Trust boundary, gateway bypass, and local mitigations: [mcp-gateway-security.md](mcp-gateway-security.md)
  (issue #229).

> [!CAUTION]
> **Production no-go (option A, default config):** `denied_resources` for `Secret` is **disabled**,
> because the `helm` toolset would otherwise not work (Helm = releases as Secrets). Thus the
> sandbox agent can **read all cluster Secrets incl. `.data`** via `resources_get`/`resources_list`
> (e.g. Helm release values, DB/LDAP/Kafka/registry passwords). For production clusters this
> mode of operation is not permissible — either omit the MCP server there or enable `denied_resources`
> (Helm tools are then gone).

## References (via ctx7 / GitHub)

- Config reference: `containers/kubernetes-mcp-server` → `docs/configuration.md`
- Releases (Windows binary): https://github.com/containers/kubernetes-mcp-server/releases
- sbx MCP gateway: `npx ctx7 docs /docker/docs "sbx mcp add register MCP server url"`
