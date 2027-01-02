## Docker MCP

On a sandbox started with `--static-mcp idea,k8s,docker,browser`, a local Docker MCP server
(PyPI `mcp-server-docker-dboeckli`, started host-side via `uvx`) is exposed through the same sbx MCP
gateway. Tools arrive as `{{MCP_PREFIX}}<tool>`; since 0.8.0 every Docker tool is prefixed with `docker_`
(the gateway namespace is flat and globally unique, so `docker_events_list` no longer collides with the
Kubernetes `events_list`). Read-only tools (26) — `docker_list_containers`, `docker_list_images`,
`docker_list_networks`, `docker_list_volumes`, `docker_fetch_container_logs`, `docker_buildx_list`,
`docker_buildx_history`, `docker_buildx_logs`, `docker_buildx_du`, `docker_buildx_inspect`,
`docker_compose_ps`, `docker_compose_config`, `docker_compose_logs`,
`docker_system_df`, `docker_system_info`, `docker_version`, `docker_status`, `docker_image_inspect`, `docker_image_history`,
`docker_container_inspect`, `docker_container_processes`, `docker_container_stats`, `docker_container_health`,
`docker_network_inspect`, `docker_volume_inspect`, `docker_events_list` — are `allow`; the write/destructive tools
(34: `docker_create_container`, `docker_run_container`, `docker_recreate_container`, `docker_start_container`,
`docker_stop_container`, `docker_remove_container`, `docker_pull_image`, `docker_push_image`,
`docker_build_image`, `docker_buildx_build`, `docker_buildx_create`, `docker_buildx_use`, `docker_buildx_rm`,
`docker_compose_up`, `docker_compose_down`, `docker_compose_pull`, `docker_remove_image`,
`docker_create_network`, `docker_remove_network`, `docker_network_connect`, `docker_network_disconnect`,
`docker_network_prune`, `docker_create_volume`, `docker_remove_volume`, `docker_image_tag`,
`docker_container_commit`, `docker_container_pause`, `docker_container_unpause`, `docker_container_exec`,
`docker_system_prune`, `docker_container_prune`, `docker_image_prune`, `docker_volume_prune`,
`docker_buildx_prune`) are **`ask`** (per-call approval, not permanently granted). The Docker tools are split
into lazy curation groups (`docker` 18 read-only core, `docker-compose` 6, `docker-buildx` 10,
`docker-write` 26) — enable them via `curator_enable_group <name>`. Setup: `docs/operations/mcp/docker-mcp-server.md`.

Since 0.9.0 the list tools (`docker_list_containers`/`_images`/`_volumes`) default to `format="summary"`
(compact, no labels/nested image); pass `format="full"` for inspect-level data. Logs and attached
`docker_run_container` output are capped at the last 20 KiB (`truncated`/`bytes`); since 0.10.0
`docker_recreate_container` supports `preserve_configuration=true`. Since 0.15.0–0.17.0: Compose
inspection (`ps`/`config` with environment/build-arg redaction/`logs`), Compose lifecycle (`up`/`down`/`pull`),
Buildx builder lifecycle (`create`/`use`/`rm`), prune filters (`label`/`until`), `docker_push_image` streams
`{output, truncated, bytes}`, `docker_container_health` caps its health log at 500 characters, and
`docker_build_image`/`docker_container_exec` are destructive (absent under `--disable-destructive`/`--read-only`).
