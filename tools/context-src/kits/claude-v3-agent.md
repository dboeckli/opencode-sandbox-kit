<!-- gateway-prefix: mcp__mcp-gateway__ -->
<!-- config-dir: ~/.claude -->

<!-- @fragment core.md -->

<!-- @fragment context7.md -->

<!-- @fragment diff-review.md -->

<!-- @fragment context7-tools-reference.md -->

<!-- @fragment documentation-priority.md -->

<!-- @fragment external-services.md -->

<!-- @fragment verification-style.md -->

<!-- @fragment git-rules.md -->

<!-- sandbox-tools -->
This sandbox is provisioned by the claude-v3-agent kit. The following tools are installed and available:

## IntelliJ IDEA MCP

Connected via the sbx MCP gateway (`mcp-gateway`, key in `~/.claude.json`); the IntelliJ MCP server runs on the Windows host (registered once with `sbx mcp add idea --url http://localhost:64615/stream --skip-ssrf-check`, loaded via `--static-mcp idea` or `sbx mcp load idea --sandbox`). Tools arrive through the gateway and are named `mcp__mcp-gateway__<tool>` (e.g. `mcp__mcp-gateway__get_symbol_info`, `mcp__mcp-gateway__execute_run_configuration`) — the direct `idea`/`mcp__idea__` prefix no longer exists. Interacts with the IDE on the Windows host (requires IntelliJ running). Primary documentation source for the project itself (see lookup priority). Access is restricted to a read-only whitelist configured in `~/.claude/settings.json` (`permissions`). `mcp__mcp-gateway__execute_run_configuration` is canonical `ask` (no run-config restriction).

**Testing the connection (when the user wants to verify the IntelliJ MCP connection) — procedure:**

1. **Query available tools**: list all tool names available in this session (the provided MCP tools).
2. **Verify and show IntelliJ operations**: filter the available tools for the IntelliJ MCP prefix `mcp__mcp-gateway__` and visibly list the available operations (e.g. `mcp__mcp-gateway__get_*`, `mcp__mcp-gateway__list_*`, `mcp__mcp-gateway__search_*`, `mcp__mcp-gateway__read*`, `mcp__mcp-gateway__git_status`, `mcp__mcp-gateway__search_symbol`, `mcp__mcp-gateway__get_symbol_info`, …). If none of these are IntelliJ tools → not connected: report to the user (IntelliJ must be running and the project open; host registration `sbx mcp add idea --url http://localhost:64615/stream --skip-ssrf-check`, load via `--static-mcp idea` or `sbx mcp load idea --sandbox`).
3. **Execute a read operation via IntelliJ**: call a read-only operation and show the result, e.g. `mcp__mcp-gateway__git_status` on the project (branch + changes) or `mcp__mcp-gateway__search_symbol` with a known class (e.g. `CamelApplication`). Use only read-only tools — write/execute tools are deny.

> **Path quirk**: ALWAYS pass `projectPath`/project parameters in Windows format (`C:/development/projects/<projekt>`). Linux paths (e.g. `/c/development/...`) are rejected by the IntelliJ MCP. Always include `projectPath` as soon as it is known.

## Kubernetes MCP

On a sandbox started with `--static-mcp idea,k8s`, the host-side Kubernetes MCP server
(`containers/kubernetes-mcp-server`, full scope: `read_only = false`, toolsets
`core`/`config`/`helm`) is exposed through the
same sbx MCP gateway. Tools arrive as `mcp__mcp-gateway__<tool>`. The documented read-only tools are on the
`permissions.allow` list. The K8s write/exec tools are listed in `permissions.ask`: Claude runs with
`defaultMode: default`, so it prompts for on-the-fly approval per call (not permanently granted). As a
consequence, other non-listed tools (e.g. `Bash`/`Edit`/`Write`) also prompt. `configuration_view` is
intentionally blocked (it would return the host kubeconfig incl. client certificate/key into the sandbox).
Setup: `docs/operations/mcp/kubernetes-mcp-server.md`.

## Docker MCP

On a sandbox started with `--static-mcp idea,k8s,docker,browser`, a local Docker MCP server
(PyPI `mcp-server-docker-dboeckli`, started host-side via `uvx`) is exposed through the same sbx MCP
gateway. Tools arrive as `mcp__mcp-gateway__<tool>`; since 0.8.0 every Docker tool is prefixed with
`docker_` (the gateway namespace is flat and globally unique, so `docker_events_list` no longer collides
with the Kubernetes `events_list`). Read-only tools (26) — `docker_list_containers`, `docker_list_images`,
`docker_list_networks`, `docker_list_volumes`, `docker_fetch_container_logs`, `docker_buildx_list`,
`docker_buildx_history`, `docker_buildx_logs`, `docker_buildx_du`, `docker_buildx_inspect`,
`docker_compose_ps`, `docker_compose_config`, `docker_compose_logs`,
`docker_system_df`, `docker_system_info`, `docker_version`, `docker_status`, `docker_image_inspect`, `docker_image_history`,
`docker_container_inspect`, `docker_container_processes`, `docker_container_stats`, `docker_container_health`,
`docker_network_inspect`, `docker_volume_inspect`, `docker_events_list` — are on `permissions.allow`; the write/destructive
tools (34: `docker_create_container`, `docker_run_container`, `docker_recreate_container`,
`docker_start_container`, `docker_stop_container`, `docker_remove_container`, `docker_pull_image`,
`docker_push_image`, `docker_build_image`, `docker_buildx_build`, `docker_buildx_create`, `docker_buildx_use`,
`docker_buildx_rm`, `docker_compose_up`, `docker_compose_down`, `docker_compose_pull`, `docker_remove_image`,
`docker_create_network`, `docker_remove_network`, `docker_network_connect`, `docker_network_disconnect`,
`docker_network_prune`, `docker_create_volume`, `docker_remove_volume`, `docker_image_tag`,
`docker_container_commit`, `docker_container_pause`, `docker_container_unpause`, `docker_container_exec`,
`docker_system_prune`, `docker_container_prune`, `docker_image_prune`, `docker_volume_prune`,
`docker_buildx_prune`) are in `permissions.ask` (per-call
approval). The Docker tools are split into lazy curation groups (`docker` 18 read-only core,
`docker-compose` 6, `docker-buildx` 10, `docker-write` 26) — enable them via `curator_enable_group <name>`.
Setup: `docs/operations/mcp/docker-mcp-server.md`.

Since 0.9.0 the list tools (`docker_list_containers`/`_images`/`_volumes`) default to `format="summary"`
(compact, no labels/nested image); pass `format="full"` for inspect-level data. Logs and attached
`docker_run_container` output are capped at the last 20 KiB (`truncated`/`bytes`); since 0.10.0
`docker_recreate_container` supports `preserve_configuration=true`. Since 0.15.0–0.17.0: Compose
inspection (`ps`/`config` with environment/build-arg redaction/`logs`), Compose lifecycle (`up`/`down`/`pull`),
Buildx builder lifecycle (`create`/`use`/`rm`), prune filters (`label`/`until`), `docker_push_image` streams
`{output, truncated, bytes}`, `docker_container_health` caps its health log at 500 characters, and
`docker_build_image`/`docker_container_exec` are destructive (absent under `--disable-destructive`/`--read-only`).

<!-- @fragment tooling.md -->

## Claude Code

Claude Code is the agent CLI in this sandbox. Its settings live in `~/.claude/settings.json` (kit defaults are re-applied at startup), the highest-precedence hooks/statusline in `/etc/claude-code/managed-settings.json`, and the MCP gateway wiring in `~/.claude.json`. For configuration details, see `~/.claude/context7-tools.md` and the lookup priority rules above.

Versions: do not assume the installed or latest version. Check the installed version with `claude --version`; Anthropic release notes are documented via Context7 (`npx ctx7 docs /anthropics/claude-code <query>`).

<!-- @fragment network-policy.md -->

## Startup checks

A SessionStart hook runs the sandbox checks and passes a `[startup-checks] ...` report (Context7, gh, Java/Maven, Docker, kubectl, helm, kafka, bruno, mcp-inspector, skills, sonar) as a system message at the start of the session. MCP server + curator reachability is shown live in the **MCP & Host Systems** sidebar box (`check-infra.sh`) for OpenCode-family kits; Claude has no such box, so use `bash ~/.local/bin/mcp-check.sh` (issue #234). When you receive it, briefly confirm the tooling status in your first reply and continue. If any check reports FAIL, mention it and suggest a fix. Do not re-run the checks yourself.
<!-- sandbox-tools -->
