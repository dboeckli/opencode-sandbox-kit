<!-- gateway-prefix: mcp-gateway_ -->
<!-- config-dir: ~/.vibe -->

<!-- @fragment core.md -->

<!-- @fragment context7.md -->

<!-- @fragment diff-review.md -->

<!-- @fragment documentation-priority.md -->

<!-- @fragment external-services.md -->

<!-- @fragment git-rules.md -->

<!-- sandbox-tools -->
This sandbox is provisioned by the mistral-vibe-agent kit. The following tools are installed and available:

## IntelliJ IDEA MCP

The IntelliJ MCP server runs on the Windows host and is exposed through the sbx MCP gateway. Register it once on
the host (`sbx mcp add idea --url http://localhost:64615/stream --skip-ssrf-check`) and create the sandbox with
`--static-mcp idea` (or `sbx mcp load idea --sandbox`). Tools arrive through the gateway as `mcp-gateway_<tool>`
(e.g. `mcp-gateway_get_symbol_info`, `mcp-gateway_search_symbol`, `mcp-gateway_analyze_calls`).

The gateway is wired into Vibe via `~/.vibe/config.toml` (a `[[mcp_servers]]` entry, `transport = "streamable-http"`,
`url = "http://mcp-gateway.docker.internal/mcp"`, static auth `Authorization: Bearer proxy-managed`). Because the
image launches Vibe with `--agent auto-approve` (all tool calls approved without prompting), the read-only policy
is enforced by a `pre_tool` hook in `~/.vibe/hooks.toml` (`~/.config/sandbox-kit/vibe-mcp-guard.py`), not by the
permission prompt: read-only tools (`get_*`, `list_*`, `search_*`, `read*`, `analyze_calls`, `git_status`,
`lint_files`, …) plus the Kubernetes read-only tools (`api_resources_list`, `events_list`, `namespaces_list`, `nodes_log`,
`nodes_stats_summary`, `nodes_top`, `pods_get`, `pods_list`, `pods_list_in_namespace`, `pods_log`, `pods_top`,
`projects_list`, `resources_get`, `resources_list`, `helm_list` — `configuration_view` is blocked) are allowed;
write/execute tools and the gateway builtins (`mcp-gateway_code-mode`, `mcp-gateway_mcp-exec`,
`mcp-gateway_mcp-find`, …) are denied. `mcp-gateway_execute_run_configuration` is canonical `ask` but
denied here (no prompt). The `pre_tool` hook only supports `allow`/`deny` (no `ask`): **every** canonical
`ask` tool is denied here, so effectively only the `allow` (read-only) tools are usable — K8s write/exec
tools cannot be released on the fly in Vibe.

Use them to interact with the IntelliJ IDE on the Windows host: navigate code, run inspections, query the database.
Requires IntelliJ IDEA running on the host with the MCP server plugin enabled.
Docs: `npx ctx7 docs /websites/jetbrains_help <query>` (JetBrains product docs, general); `/jetbrains/intellij-sdk-docs` (plugin SDK), `/jetbrains/intellij-community` (platform/MCP).

**Testing the connection (when the user wants to verify the IntelliJ MCP connection) — procedure:**

1. **Query available tools**: list all tool names available in this session (the provided MCP tools).
2. **Verify and show IntelliJ operations**: filter the available tools for the IntelliJ MCP prefix `mcp-gateway_` and visibly list the available operations (e.g. `mcp-gateway_get_*`, `mcp-gateway_list_*`, `mcp-gateway_search_*`, `mcp-gateway_read*`, `mcp-gateway_git_status`, `mcp-gateway_search_symbol`, `mcp-gateway_get_symbol_info`, …). If none of these are IntelliJ tools → not connected: report to the user (IntelliJ must be running and the project open; host registration `sbx mcp add idea --url http://localhost:64615/stream --skip-ssrf-check`, load via `--static-mcp idea` or `sbx mcp load idea --sandbox`).
3. **Execute a read operation via IntelliJ**: call a read-only operation and show the result, e.g. `mcp-gateway_git_status` on the project (branch + changes) or `mcp-gateway_search_symbol` with a known class (e.g. `CamelApplication`). Use only read-only tools — write/execute tools are deny.

> **Path quirk**: ALWAYS pass `projectPath`/project parameters in Windows format (`C:/development/projects/<projekt>`). Linux paths (e.g. `/c/development/...`) are rejected by the IntelliJ MCP. Always include `projectPath` as soon as it is known.

<!-- @fragment tooling.md -->

## Mistral Vibe docs

Mistral Vibe is available in Context7 (`npx ctx7 docs /mistralai/mistral-vibe <query>`) and on GitHub
(https://github.com/mistralai/mistral-vibe). Configuration lives in `~/.vibe/config.toml` (or `./.vibe/config.toml`);
user-level instructions in `~/.vibe/AGENTS.md`, project instructions in the project's `AGENTS.md`.
`VIBE_HOME` overrides the config directory.

The model selected at every start is pinned to **GLM-5.3-Flash**: `active_model = "glm-flash"` in `config.toml`
plus `VIBE_ACTIVE_MODEL=glm-flash` (kit `environment.variables`, env layer wins → a persisted `/model` choice does
not leak into the next launch). It is served directly by **Z.AI** through the
OpenAI-compatible `zai` provider (`[[providers]]` → `https://api.z.ai/api/paas/v4`, `ZAI_API_KEY`; `[[models]]`
`glm-flash` → `glm-5.3-flash`). The flagship **GLM-5.3** is also available directly via Z.AI (alias `glm-5.3` →
`glm-5.3`, same provider/credential; ~10x the price, stronger on agent/coding benchmarks), and **GLM-4.7-Flash**
is a free, lightweight text model (alias `glm-4.7-flash`, 200K context). None of them is available via Mistral.
The key is proxy-managed (`ZAI_API_KEY=proxy-managed`); the sandbox proxy injects the real key for `api.z.ai`.
Switch models with `/model`.
Alternative: Mistral hosts GLM 5.3 itself as `zai-glm-5-3` (alias `glm`, provider `mistral`, same
`MISTRAL_API_KEY`). Other Mistral-hosted IDs: `zai-glm-5-2`, `mistral-large-latest`, `codestral-latest`.

<!-- @fragment network-policy.md -->

## Startup checks

The checks live in `~/.config/sandbox-kit/run-checks.sh` (Context7, gh, Java/Maven, Docker, kubectl,
helm, kafka, bruno, mcp-inspector, skills, sonar, vibe). MCP server + curator reachability is only shown by `bash ~/.local/bin/mcp-check.sh` / `check-infra.sh` (Vibe has no live sidebar box); the report carries no `mcp-*` tokens (issue #234). Vibe has no automatic hook that injects a report, so run it manually for the tooling
status:

```bash
bash ~/.config/sandbox-kit/run-checks.sh
```

If a check reports FAIL, mention it and suggest a fix. Details: `~/.config/sandbox-kit/startup-checks.md`.
<!-- sandbox-tools -->

<!-- @fragment sandbox-environment.md -->
