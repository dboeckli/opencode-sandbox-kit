# Docker MCP Server on the Windows Host (locally via `uvx`)

Issue: #165 — Host Docker access from
the sandbox **without an open `2375` port** (see #71).

**Decision:** Host Docker access via a **local Docker MCP server**
([`ckreiling/mcp-server-docker`](https://github.com/ckreiling/mcp-server-docker), Python) — for the
buildx queries (`docker_buildx_list`/`docker_buildx_history`/`docker_buildx_logs`, issue #250) using the fork
[`dboeckli/mcp-server-docker`](https://github.com/dboeckli/mcp-server-docker), started from the
PyPI wheel `mcp-server-docker-dboeckli==0.17.0` (distribution ≠ command name, issue #286). The server is
started **host-side via `uvx`** and registered with the **sbx MCP Gateway** (`sbx mcp add --command …`). The sandbox communicates exclusively via MCP; the direct `2375` port is removed
from the network allowlist. Same pattern as for the Kubernetes MCP (issue #40).

> **Why not the Docker MCP Toolkit?** Rejected (see #165): The official catalog has **no**
> local daemon manager (only `dockerhub`/`docker-docs`), and the official `docker` passthrough is
> `type: poci` — the Desktop CLI rejects it (`unsupported server type: poci`).

```text
Sandbox ── MCP ──▶ sbx MCP Gateway (Host) ── stdio ──▶ uvx mcp-server-docker (Host)
                                                              │ Docker-Socket (Host)
                                                              ▼
                                                         docker.sock (Docker Desktop)
```

> [!WARNING]
> **Host-root equivalent.** The server controls the host Docker daemon. When write tools are enabled,
> arbitrary operations are possible (incl. `container run -v /:/host`). Only for dev hosts. The
> `mcp-gateway_*` whitelist (read-only `allow`, write `ask`) is an **agent guardrail**, not a
> network/sandbox boundary: The gateway is directly reachable from the sandbox via `curl` (sentinel
> `Bearer proxy-managed`) and executes the tools of all registered servers — see issue #229.

> All commands run in **PowerShell on the Windows host** (not in the sandbox). The server
> is started by the sbx MCP Gateway as a stdio process — no manual start needed.

## Prerequisites (Host)

- **`uv`/`uvx`** (Astral; brings its own Python → no separate Python required).
- **Docker Desktop** is running (the server uses the host daemon via `docker.from_env()`).
- **`sbx`** CLI.
- Optional for variant 2 (containerized): an `mcp-server-docker` image.

## 1. Install `uv`

```powershell
winget install --id=astral-sh.uv -e
# alternatively:
# powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"

# new shell, then check:
uv --version
uvx --version
```

## 2. Server startup test

```powershell
uvx --from "mcp-server-docker-dboeckli==0.17.0" mcp-server-docker
```

The first start downloads the wheel from PyPI (no Git clone/venv build); afterwards the
**stdio MCP server** starts (no output, waits for JSON-RPC). Exit with `Ctrl+C` — a `KeyboardInterrupt`/`CancelledError` traceback may
appear in the process. That is **normal** (the server blocks on stdin; the interrupt is not
caught) and not an error.

> **PyPI pin (`mcp-server-docker-dboeckli==0.17.0`):** The server starts from the published wheel
> (no more Git clone/venv build; issue #286). Important: **distribution ≠ command** — PyPI
> `mcp-server-docker` belongs to the upstream project and stops at `0.3.0`; a plain `uvx mcp-server-docker`
> therefore yields the old upstream version **without** `buildx_*`. So always
> `--from mcp-server-docker-dboeckli==<v>`. Pinned via `==<v>` (without `v` prefix); Renovate
> (`.github/renovate.json`, PyPI datasource) and the validation check (`local-test-kits.py`) verify the
> pin against the latest PyPI version.
>
> **Version details:** Changelog/release notes in the upstream repo and the **MCP registry** (section
> below, `/versions/latest`) are the source — only the kit-relevant changes are listed here:
>
> - **0.8.0** — all tools with `docker_` prefix (fixes the gateway collision `events_list` with K8s; whitelist names).
> - **0.9.0** — list tools default to `format="summary"` (`format="full"` for the inspect data).
> - **0.11.0** — also starts without a reachable Docker daemon (`tools/list` ok, tool calls report the error).
> - **0.12.0** — optional safety modes (`--disable-destructive`/`--read-only`, per-tool filter); the kit
>   deliberately does **not** use them — the write tools remain individually approvable via the gateway `ask` rules.
> - **0.13.0** — new read-only health tool `docker_status` (daemon probe with 2 s timeout, structured
>   response `status: ok|degraded` incl. server/Docker version, latency, and redacted errors instead of an exception;
>   remains available under `--read-only`).
> - **0.14.0** — new write/prune tools: `docker_container_exec` (argv in the running container, 1–300 s
>   timeout, output capped to the last 20 KiB, no shell/TTY; destructive since 0.16.0),
>   `docker_buildx_build` (starts buildx builds, returns `buildx.build.ref` for
>   `docker_buildx_logs`) and the prune tools `docker_system_prune`, `docker_container_prune`,
>   `docker_image_prune`, `docker_volume_prune`, `docker_buildx_prune` (free space, `destructiveHint`).
>   `docker_build_image`/`docker_pull_image` now have bounded timeouts + progress output.
> - **0.15.0** — read-only Compose tools: `docker_compose_ps` (project containers, `all` also stopped ones),
>   `docker_compose_config` (resolved `config --format json`; `services.*.environment` and
>   `services.*.build.args` redacted) and `docker_compose_logs` (bounded `{logs, truncated, bytes}`,
>   last 20 KiB); all three accept `files` and/or `project`, remain available under `--read-only`.
>   Prerequisite: Compose plugin on the host; host path limitation (paths on the sandbox side
>   are not visible to the host server). Tool count **47 / 26 / 36**.
> - **0.15.1** — `docker_compose_logs` accepts `files`/`project` like the other Compose tools;
>   `docker_recreate_container` rejects explicit `detach` with `preserve_configuration=true`, legacy
>   `detach=false` returns `{mode, output, truncated, bytes}`; `docker_container_health` caps the
>   health log to 500 characters; `server.py` split into modules (facade remains).
> - **0.16.0** — Compose lifecycle `docker_compose_up` (detached, optional `services`/`build`),
>   `docker_compose_down` (`volumes` opt-in, **destructive**) and `docker_compose_pull`; Docker tools
>   `docker_network_prune` (**destructive**), `docker_network_connect`, `docker_network_disconnect`,
>   `docker_image_tag`, `docker_container_commit`, `docker_container_pause`/`docker_container_unpause`;
>   prune filters (`label`/`until`) for container/image/volume/network and `docker_image_prune(all=true)`;
>   `docker_push_image` streams `{output, truncated, bytes}` + `timeout_seconds`; Compose CLI timeouts;
>   extended `docker_compose_config` redaction (labels, command/entrypoint, secret references/
>   definitions, `x-*`); global error redaction (credentials, sockets, certificate paths, `DOCKER_*`);
>   **destructive gating tightened:** `docker_build_image` and `docker_container_exec` are now
>   destructive (absent under `--disable-destructive`/`--read-only`); bounded outputs (buildx logs/
>   inspect, container logs resource, health log truncation marker), buildx du errors per builder,
>   sub-second event windows, Compose log tail clamping, explicit `detach`/`auto_remove` rejection in
>   recreate preserve mode. Tool count **57 / 26 / 42**.
> - **0.17.0** — Buildx lifecycle `docker_buildx_create`, `docker_buildx_use`, `docker_buildx_rm`
>   (`rm` **destructive**, safety-gated); tool count **60 / 26 / 44**.

## MCP Registry entry (`registry.modelcontextprotocol.io`)

The server is additionally published in the **official MCP registry**. That is pure
metadata/discovery information: The host installation remains unchanged at the PyPI wheel
(`uvx --from mcp-server-docker-dboeckli==<pin>`); the kit pin is maintained separately (Renovate/
validation check).

- **Name:** `io.github.dboeckli/mcp-server-docker` (title "Docker MCP Server",
  repository `https://github.com/dboeckli/mcp-server-docker`)
- **Packages:** PyPI `mcp-server-docker-dboeckli` (stdio) and OCI
  `ghcr.io/dboeckli/mcp-server-docker:<version>` (stdio)
- **Version:** not pinned here — the latest version in each case is provided by `/versions/latest`
  (`_meta.…status=active`, `isLatest: true`). The source of truth for the host installation remains the
  kit pin (PyPI wheel).
- **Publish:** automatically from the release workflow since 0.12.0 (`registry-publish.yml`,
  `workflow_run` gate after successful tag builds) — no manual `mcp-publisher` anymore. The entry
  carries the same version as PyPI/OCI (currently `0.17.0`; OCI from 0.12.1 also `linux/arm64`).

> **Sandbox access:** `registry.modelcontextprotocol.io` is in the network allowlist of all
> agent kits (issue #340) — the query works directly from the sandbox (there use `curl`, not
> PowerShell):

```bash
curl -s "https://registry.modelcontextprotocol.io/v0.1/servers/io.github.dboeckli%2Fmcp-server-docker/versions/latest" \
  | jq '{name: .server.name, version: .server.version, packages: [.server.packages[].identifier], status: ._meta["io.modelcontextprotocol.registry/official"].status, latest: ._meta["io.modelcontextprotocol.registry/official"].isLatest}'
```

API (base `https://registry.modelcontextprotocol.io/v0.1`; the server name is URL-encoded as
`io.github.dboeckli%2Fmcp-server-docker`):

| Purpose | Endpoint |
|-------|----------|
| Latest version | `GET /servers/io.github.dboeckli%2Fmcp-server-docker/versions/latest` |
| Specific version | `GET /servers/io.github.dboeckli%2Fmcp-server-docker/versions/<version>` |

```powershell
# Query version + packages (PyPI/OCI) of the registry entry
(Invoke-RestMethod "https://registry.modelcontextprotocol.io/v0.1/servers/io.github.dboeckli%2Fmcp-server-docker/versions/latest").server |
    Select-Object name, version, @{ n = "packages"; e = { $_.packages.identifier } }
```

> The OCI variant (`ghcr.io/dboeckli/mcp-server-docker:<version>`) is an alternative to
> containerized registration (variant 2 below), **not** the kit default — the sbx MCP
> Gateway starts the server host-side as a stdio process from the PyPI wheel.

## 3. Register with the sbx MCP Gateway

`--command` + `--args` register the server as a **host-local stdio server**; sbx starts the process
itself. **Important:** `--command` runs in the context of the sbx host daemon — which does **not** inherit
the terminal PATH in which `uvx` may only be resolvable via a winget shim. Therefore use the **absolute path**
(exactly as for the K8s MCP).

Determine the absolute `uvx` path:

```powershell
(Get-Command uvx).Source
```

Register server:

```powershell
sbx mcp add docker --command (Get-Command uvx).Source --args "--from,mcp-server-docker-dboeckli==0.17.0,mcp-server-docker"
```

Verify registration:

```powershell
sbx mcp ls
```

Show details:

```powershell
sbx mcp inspect docker
```

> Without an absolute path, `sbx mcp add docker --command "uvx" …` registers successfully (`sbx mcp ls`
> = `ready`), but the gateway process cannot find `uvx` and does not start the server → in the sandbox
> `mcp-docker:FAIL` (see troubleshooting).

Alternatively without `uvx` shim:

```powershell
sbx mcp add docker --command (Get-Command uv).Source --args "tool,run,--from,mcp-server-docker-dboeckli==0.17.0,mcp-server-docker"
```

### Converting an existing registration

Applies e.g. when switching from a Git tag to the PyPI wheel (or from the old upstream distribution
`mcp-server-docker==0.3.0`). First remove the old registration:

```powershell
sbx mcp rm docker
```

Then register the fork:

```powershell
sbx mcp add docker --command (Get-Command uvx).Source --args "--from,mcp-server-docker-dboeckli==0.17.0,mcp-server-docker"
```

Reload the running sandbox (the `--static-mcp` set is fixed at creation) or recreate it:

```powershell
sbx mcp load docker --sandbox <name>
```

### Tool activation (server-side, from 0.12.0)

The server registers all **60** tools by default; since 0.12.0 this can already be restricted at
registration time. A filtered tool is absent from `tools/list` and a call returns
`Unknown tool`:

| Mode | Flag | Tools |
|-------|------|-------|
| Default | – | 60 |
| No destructive tools | `--disable-destructive` (alias `--no-destructive`) | 44 — without the 16 destructive tools: `docker_remove_container`, `docker_remove_image`, `docker_remove_network`, `docker_remove_volume`, `docker_recreate_container`, `docker_container_prune`, `docker_image_prune`, `docker_volume_prune`, `docker_network_prune`, `docker_system_prune`, `docker_buildx_prune`, `docker_buildx_build`, `docker_buildx_rm`, `docker_build_image`, `docker_container_exec`, `docker_compose_down` |
| Read-only | `--read-only` | 26 — only tools with `readOnlyHint=true` (incl. `docker_status`, Compose inspection `docker_compose_ps`/`_config`/`_logs` and Buildx inspection) |

- `--read-only` is stricter and wins if both flags are set.
- Per tool: `--enable-tools <name>` (overrides the mode, repeatable) and `--disable-tools <name>`;
  the same name in both lists aborts startup with an error message.
- Env equivalents (e.g. for the containerized variant): `MCP_SERVER_DOCKER_READ_ONLY`,
  `MCP_SERVER_DOCKER_DISABLE_DESTRUCTIVE` (or `…_NO_DESTRUCTIVE`), `MCP_SERVER_DOCKER_ENABLE_TOOLS`,
  `MCP_SERVER_DOCKER_DISABLE_TOOLS`.
- The flags go into the same `--args` list as `--from`/`mcp-server-docker`. Specify multiple tool names as a
  **repeated flag** — commas separate the process arguments, not the tool list:

```powershell
# read-only (26 tools)
sbx mcp add docker --command (Get-Command uvx).Source --args "--from,mcp-server-docker-dboeckli==0.17.0,mcp-server-docker,--read-only"

# without destructive tools (44), additionally docker_stop_container blocked
sbx mcp add docker --command (Get-Command uvx).Source --args "--from,mcp-server-docker-dboeckli==0.17.0,mcp-server-docker,--disable-destructive,--disable-tools,docker_stop_container"
```

> **Kit default remains "all 60" + gateway whitelist.** The write tools thus remain individually
> approvable via the `ask` rules. The server filter is a **hard** boundary (tool does not exist); the
> gateway whitelist is only an agent guardrail (issue #229); both can be combined. However, `--read-only` in the
> server completely removes the `ask` approval for write tools from the agent.

## 4. Start sandbox with Docker MCP

```powershell
sbx run ./opencode-v3-agent/ `
    --skills=off `
    --static-mcp idea,k8s,docker `
    . `
    "C:\development\maven-repo:ro"
```

`--static-mcp` is a comma-separated list; the set is fixed when **creating** the sandbox. To load into a
**running** sandbox: `sbx mcp load docker --sandbox <name>`.

## 5. Permission whitelist (Kit)

The server's tools appear (as with K8s) as `mcp-gateway_<tool>`. **`permissions.yaml` is canonical**
(generated via `tools/mcp-curator/gen-mcp-permissions.py`; effective `deny` list in `docs/operations/mcp/permissions-report.md`) —
the tool lists are deliberately **not** duplicated here. Deny-by-default, last matching rule wins:
Read-only Docker tools = `allow`, write/exec = `ask` (Vibe/Pi: `deny`, no prompt). A server filter
(section 3) can shrink the set beforehand.

> **Name collision `events_list` (resolved in 0.8.0):** The Kubernetes MCP server also offers
> an `events_list`. The gateway namespace is flat and **globally unique**: on a duplicate the
> gateway rejects the **entire** server (`502 … tool "events_list" … collides with an existing tool
> already registered for server "k8s"`); it does not merge the names. Therefore,
> since 0.8.0 mcp-server-docker prefixes all tools with `docker_`; `docker_events_list` is a separate allow rule
> (`mcp-gateway_docker_events_list`), separate from `mcp-gateway_events_list` (K8s).

> **`docker_container_stats` is both a tool *and* a resource (issue #264):** Since fork release 0.6.1 the
> server additionally offers the container stats snapshot as a tool (`docker_container_stats(container_id)`,
> one-shot snapshot); the resource `docker://containers/{container_id}/stats` remains alongside it.
> Therefore `docker_container_stats` is rightly in the `allow` list above.

### Tool curation (lazy groups, Kit)

The sbx MCP Gateway does not advertise all 60 tools immediately: The kit curation proxy divides the
Docker tools into four **lazy** groups (in `permissions.yaml`, canonical; catalog in
`tools/mcp-curator/mcp-policy.json`) — no Docker group is `default`; all are advertised only via
`curator_enable_group <name>` and released again with `curator_disable_group <name>`
(`curator_list_groups` shows the status):

| Group | Tools | Content |
|--------|------:|--------|
| `docker` | 18 | Core/read-only: `docker_status`, `docker_version`, `docker_system_df`/`_info`, `docker_list_*`, `docker_container_inspect`/`_processes`/`_stats`/`_health`, `docker_network_inspect`, `docker_volume_inspect`, `docker_image_inspect`/`_history`, `docker_fetch_container_logs`, `docker_events_list` (`allow`) |
| `docker-compose` | 6 | `docker_compose_*`: inspection `ps`/`config`/`logs` (`allow`), lifecycle `up`/`pull`/`down` (`ask`) |
| `docker-buildx` | 10 | `docker_buildx_*`: inspection `list`/`history`/`logs`/`du`/`inspect` (`allow`), lifecycle `create`/`use`/`build`/`rm`/`prune` (`ask`) |
| `docker-write` | 26 | Catch-all `docker_*` for all remaining write/destructive tools (`ask`; Vibe/Pi effectively `deny`) |

The order in `permissions.yaml` matters: the specific groups (`docker-compose`,
`docker-buildx`) come before `docker` and before the broad catch-all `docker-write`; a new,
not yet classified `docker_*` tool lands in `docker-write` until classified. The
effect (`allow`/`ask`) comes from the `rules` in `permissions.yaml` (generated via
`tools/mcp-curator/gen-mcp-permissions.py`).

## Variant 2 — containerized (optional)

Instead of `uvx`, start the server as a container (host Docker via socket mount):

```powershell
# in the cloned repo:
docker build -t mcp-server-docker .
sbx mcp add docker --command (Get-Command docker).Source --args "run,-i,--rm,-v,/var/run/docker.sock:/var/run/docker.sock,mcp-server-docker"
```

> Here too, use the **absolute `docker` path** (`(Get-Command docker).Source`) — the gateway daemon
> does not inherit the terminal PATH.

## Troubleshooting

| Symptom | Cause / Fix |
|---------|---------------|
| `mcp-docker:FAIL` in the sandbox (startup check/sidebar), but `mcp-k8s:OK` | The gateway process cannot find `uvx` (daemon PATH ≠ terminal PATH). **Fix:** re-register with an absolute path (`sbx mcp rm docker`, then `sbx mcp add docker --command (Get-Command uvx).Source --args "--from,mcp-server-docker-dboeckli==0.17.0,mcp-server-docker"`), then `sbx mcp load docker --sandbox <name>` or recreate the sandbox. |
| `mcp-docker:FAIL` with diagnostic `"status":"degraded"` (stderr) | The MCP server is running, but the **host Docker daemon** is not reachable (e.g. Docker Desktop stopped). Since 0.13.0 the startup check verifies this via the read-only tool `docker_status` (status `ok`/`degraded`, 2 s timeout). Start Docker Desktop, rerun the check. |
| `sbx mcp load docker` fails with `502 … tool "events_list" … collides with an existing tool already registered for server "k8s"` | **0.7.0** with unprefixed tool names is still running on the host. **Fix:** re-register at the pin (`sbx mcp rm docker` + `add …==<pin>`, see above) and `sbx mcp load docker --sandbox <name>`; only then expect `mcp-docker:OK`. |
| `sbx mcp add` ok, but no Docker tools in `tools/list` | Server is not part of the sandbox's `--static-mcp` set (set is fixed at creation) → `sbx mcp load docker --sandbox <name>` or recreate. |
| First check briefly `FAIL`, then `OK` | `uvx` downloads the PyPI wheel on first start → short startup timeout (gateway start probe); check again. |
| Tool error "Cannot connect to the Docker daemon" | Docker Desktop is not running or the user is not in `docker-users` (host Docker socket required). |

## Operations

| Action | Command |
|--------|--------|
| Update (new version) | Merge Renovate PR for `docs/operations/mcp/docker-mcp-server.md` (`mcp-server-docker-dboeckli==<v>`), then re-register on the host: `sbx mcp rm docker` + `sbx mcp add docker --command (Get-Command uvx).Source --args "--from,mcp-server-docker-dboeckli==<new>,mcp-server-docker"`; running sandbox: `sbx mcp load docker --sandbox <name>` |
| Check status | `sbx mcp ls` (status `ready`), `sbx mcp inspect docker` (command/args) |
| Check in sandbox | `sbx exec <name> bash -lc 'bash ~/.local/bin/mcp-check.sh'` → `mcp-docker:OK` (since 0.13.0 incl. `docker_status` health probe: `OK` only with reachable host daemon; older host registrations fall back to tool presence) |
| Load into running sandbox | `sbx mcp load docker --sandbox <name>` |
| Remove registration | `sbx mcp rm docker` |

## Verification

- **Host:** `sbx mcp ls` shows `docker`; `sbx mcp inspect docker` shows command/args (absolute `uvx` path + `mcp-server-docker-dboeckli==0.17.0`).
- **Sandbox:** MCP handshake `tools/list` contains the Docker tools (`docker_list_containers`, …); a
  read tool (`docker_list_containers`) runs without a prompt, a write tool (`docker_run_container`) triggers the
  `ask` prompt. Since 0.13.0 the startup check (`mcp-check.sh`) calls `docker_status`: `mcp-docker:OK`
  then **also** means that the host daemon is reachable (`status: ok`); `degraded` → `mcp-docker:FAIL`
  with diagnostic on stderr.
- **After phase 2:** `host.docker.internal:2375` (+ `localhost`/`127.0.0.1`) removed from all `spec.yaml` (descriptor allowlist); the `docker-host` check (`run-checks.sh` 5b) replaces/removes it.

## Security (in brief)

- No open host port in the sandbox allowlist anymore (instead of `2375`).
- The MCP server + Docker socket remain host-side; the sandbox only sees MCP tools.
- Limitation = **agent guardrail** (`mcp-gateway_*` whitelist, read-only `allow`, write `ask`), **no**
  network/sandbox boundary: The gateway is reachable from the sandbox via `curl` (issue #229).
- Details + local mitigations: [mcp-gateway-security.md](mcp-gateway-security.md).

## Related

- #165 (ticket), #71 (`2375` removed from the allowlist), #40 (K8s MCP pattern), #160 (maintain allowlist centrally),
  #163 (IntelliJ MCP direct bypass), #229 (gateway bypass + mitigations).
