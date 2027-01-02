<!-- gateway-prefix: mcp-gateway_ -->

<!-- @fragment harte-regeln-immer-befolgen.md -->

<!-- @fragment matt-pocock-skills-projekt-konfiguration.md -->

<!-- @fragment steps.md -->

<!-- @fragment diff-review-in-intellij-pflicht.md -->

<!-- @fragment git-commits-nachfragen-pflicht.md -->

<!-- @fragment feature-branches-pflicht.md -->

## GitHub Actions: `action_required` — release build manually (mandatory)

If a CI run after push/PR ends with **`action_required`** (typically: no job started, PR status
"Expected — Waiting" or `BLOCKED`), this is usually due to the **manual approval requirement for
changed pipelines** (`.github/workflows/*.yml` was changed in the branch/PR). **Point out to the
developer to release the build manually in the GitHub UI** (Actions tab → Run → "Review" /
Approve) and wait for approval. **No workarounds** to bypass the approval: no
closing/reopening the PR, no rerun via the API, no force-push/empty commit.

<!-- sandbox-tools -->
This sandbox is provisioned by the mammouth-agent kit. The following tools are installed and available:

## Mammouth Code docs

Mammouth Code is not in Context7 (no `/mammouth-ai/code` library). Use the official docs at
**https://info.mammouth.ai/docs/mammouth-code** for Mammouth-specific behavior (installation, update/uninstall,
`mammouth -c`, model effort levels via `Ctrl+P`/`Ctrl+T`). The API docs live at
**https://info.mammouth.ai/docs/api-quick-start**. Since Mammouth Code is an OpenCode fork, OpenCode docs
(`npx ctx7 docs /anomalyco/opencode <query>` or `/websites/opencode_ai`) apply for CLI/configuration details.

## IntelliJ IDEA MCP

The IntelliJ MCP server runs on the Windows host and is exposed through the sbx MCP gateway (`mcp-gateway`, host
registration: `sbx mcp add idea --url http://localhost:64615/stream --skip-ssrf-check`; loaded via `--static-mcp idea`
or `sbx mcp load idea --sandbox`). Tools arrive through the gateway and are prefixed `mcp-gateway_` (e.g.
`mcp-gateway_analyze_calls`, `mcp-gateway_execute_run_configuration`) — the direct `idea_` prefix no longer exists.
Mammouth is **not** an sbx agent integration, so `sbx` does not inject the gateway client: the kit declares it
itself (`mcp` block in `~/.config/mammouth/opencode.jsonc` → `http://mcp-gateway.docker.internal/mcp`, Issue #139).
Without that block no `mcp-gateway_*` tool reaches the agent, even when `mcp-check.sh` reports the gateway as OK.
Exposed via a **permission whitelist** in `~/.config/mammouth/opencode.jsonc` (deny-by-default, only read-only
operations allowed): `mcp-gateway_get_*`, `mcp-gateway_list_*`, `mcp-gateway_search_*`, `mcp-gateway_read*`,
`mcp-gateway_generate_*`, `mcp-gateway_xdebug_get_*`, `mcp-gateway_xdebug_list_*` and individually
`mcp-gateway_analyze_calls`, `mcp-gateway_git_status`, `mcp-gateway_lint_files`,
`mcp-gateway_fetch_query_result`, `mcp-gateway_preview_table_data`,
`mcp-gateway_test_database_connection`, `mcp-gateway_introspect_schema`, `mcp-gateway_run_inspection_kts`,
`mcp-gateway_validate_inspection_kts`, `mcp-gateway_build_project` (compiles the project in IntelliJ — deliberately
allowed, without ask), `mcp-gateway_open_file_in_editor` (opens files in the IntelliJ editor — deliberately allowed, without ask)
as well as the K8s read-only tools of the host-side Kubernetes MCP server (`api_resources_list`, `events_list`, `namespaces_list`,
`nodes_log`, `nodes_stats_summary`, `nodes_top`, `pods_get`, `pods_list`, `pods_list_in_namespace`, `pods_log`,
`pods_top`, `projects_list`, `resources_get`, `resources_list`, `helm_list` — each with the `mcp-gateway_` prefix;
see `docs/operations/mcp/kubernetes-mcp-server.md`; `configuration_view` deliberately blocked). All other K8s tools
(`pods_delete`, `pods_exec`, `pods_run`, `resources_create_or_update`, `resources_delete`, `resources_scale`,
`helm_install`, `helm_uninstall`, `vm_*`, `tekton_*`, …) are **`ask`** — on-the-fly approval per call.
For the local Docker MCP server (`docs/operations/mcp/docker-mcp-server.md`, Issue #165), since 0.8.0 **all**
tools carry the `docker_` prefix (flat, globally unique gateway namespace — `docker_events_list` no longer collides
with the Kubernetes MCP's `events_list`). Read-only tools (`mcp-gateway_docker_list_*` for
containers/images/networks/volumes, `mcp-gateway_docker_fetch_container_logs`,
`mcp-gateway_docker_buildx_list`/`buildx_history`/`buildx_logs`/`buildx_du`/`buildx_inspect`,
`mcp-gateway_docker_system_df`/`system_info`/`version`/`status`, `mcp-gateway_docker_image_inspect`/`image_history`,
`mcp-gateway_docker_container_inspect`/`container_processes`/`container_stats`/`container_health`,
`mcp-gateway_docker_network_inspect`/`volume_inspect`, `mcp-gateway_docker_events_list`) are `allow`, the
write tools (`mcp-gateway_docker_run_container`, `mcp-gateway_docker_remove_container`,
`mcp-gateway_docker_build_image`, `mcp-gateway_docker_create_volume`, …) **`ask`**.
Write/execute tools (`mcp-gateway_apply_patch`,
`mcp-gateway_execute_terminal_command`, `mcp-gateway_execute_tool`,
`mcp-gateway_execute_sql_query`, debugger control, gateway builtins like `mcp-gateway_code-mode`/`mcp-gateway_mcp-exec`,
...) are hidden and cannot be called. `mcp-gateway_execute_run_configuration` is only possible with confirmation (`ask`);
there is no run-config restriction anymore. Use them to interact with the IntelliJ IDE on the Windows host:
navigate code, run inspections, and query the database. These tools require IntelliJ IDEA to be running on the
host with the MCP server plugin enabled.
Docs: `npx ctx7 docs /websites/jetbrains_help <query>` (JetBrains product docs, general); `/jetbrains/intellij-sdk-docs` (plugin SDK), `/jetbrains/intellij-community` (platform/MCP).

**Testing the connection (when the user wants to verify the IntelliJ MCP connection) — procedure:**

1. **Query available tools**: list all tool names available in this session (the provided MCP tools).
2. **Verify and show IntelliJ operations**: filter the available tools for the IntelliJ MCP prefix `mcp-gateway_` and visibly list the available operations (e.g. `mcp-gateway_get_*`, `mcp-gateway_list_*`, `mcp-gateway_search_*`, `mcp-gateway_read*`, `mcp-gateway_git_status`, `mcp-gateway_search_symbol`, `mcp-gateway_get_symbol_info`, …). If none of these are IntelliJ tools → not connected: report to the user (IntelliJ must be running and the project open; host registration `sbx mcp add idea --url http://localhost:64615/stream --skip-ssrf-check`, load via `--static-mcp idea` or `sbx mcp load idea --sandbox`).
3. **Execute a read operation via IntelliJ**: call a read-only operation and show the result, e.g. `mcp-gateway_git_status` on the project (branch + changes) or `mcp-gateway_search_symbol` with a known class (e.g. `CamelApplication`). Use only read-only tools — write/execute tools are deny.

> **Path quirk**: ALWAYS pass `projectPath`/project parameters in Windows format (`C:/development/projects/<projekt>`). Linux paths (e.g. `/c/development/...`) are rejected by the IntelliJ MCP. Always include `projectPath` as soon as it is known.

<!-- @fragment context7-2.md -->

<!-- @fragment skills-cli-2.md -->

<!-- @fragment java-maven-2.md -->

## Docker CLI

`docker` CLI is installed and connects to the isolated Docker daemon inside the sandbox microVM. Use it to build/pull/run containers. The Docker socket is not the host socket.

> **Host Docker access:** via a **local Docker MCP server** (`mcp-server-docker-dboeckli` PyPI wheel via `uvx`, host-side
> registered with the sbx MCP Gateway) — no open `2375` port. The tools run through the gateway and are
> gated by the permission whitelist (read-only `allow`, write `ask`). See `docs/operations/mcp/docker-mcp-server.md`
> (Issue #165). Note: the whitelist is an agent guardrail, not a network boundary — the gateway itself is reachable from
> the sandbox via `curl` (residual risk, Issue #229).

Also includes the **docker compose** plugin (`/usr/local/lib/docker/cli-plugins/docker-compose`) — `docker compose up` works for projects with `compose.yaml`.
Docs: `npx ctx7 docs /docker/docs <query>` (e.g. `/docker/docs` for the Docker docs, `/docker/compose`, `/dockerfile`).

**sbx CLI** (on the host via PowerShell): `--help` outputs of the pinned version offline under `~/sbx-cli.md` (kit bundle `files/home/sbx-cli.md`, version see header); commands/manuals also via `npx ctx7 docs /docker/docs <query>` (docs `main`, not the pin).

<!-- @fragment kubectl-2.md -->

<!-- @fragment helm-2.md -->

<!-- @fragment kafka-cli-2.md -->

<!-- @fragment bruno-cli.md -->

<!-- @fragment mcp-inspector-cli.md -->

<!-- @fragment runtime-tools-clis-docs-via-ctx7.md -->

<!-- @fragment related-tooling-docs-not-installed-docs-via-ctx7.md -->

<!-- @fragment languages-formats-docs-via-ctx7.md -->

<!-- @fragment gh-github-cli-2.md -->

<!-- @fragment github-packages-maven-2.md -->

<!-- @fragment opencode.md -->

<!-- @fragment network-policy.md -->

<!-- @fragment stack-overflow-api-optionale-fallback-quelle.md -->

<!-- @fragment sonarcloud-ci-ergebnis-abfragen.md -->

<!-- @fragment sonatype-central-portal-deployment-status.md -->

<!-- @fragment offline-documentation-repsy.md -->

## Startup checks

A hook injects a `[startup-checks] ...` report (Context7, gh, Java/Maven, Docker, kubectl, helm, kafka, skills, sonar, mammouth) into the system prompt at the start of the session. MCP server + curator reachability is shown live in the **MCP & Host Systems** sidebar box (`check-infra.sh`), not in this report (issue #234). When you see it, briefly confirm the tooling status in your first reply and continue. If any check reports FAIL, mention it and suggest a fix. Do not re-run the checks yourself.
<!-- sandbox-tools -->

<!-- @fragment sandbox-environment.md -->
