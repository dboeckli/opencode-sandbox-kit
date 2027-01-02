## IntelliJ IDEA MCP

Connected via the sbx MCP gateway (`mcp-gateway`); the IntelliJ MCP server runs on the Windows host (registered once with `sbx mcp add idea --url http://localhost:64615/stream --skip-ssrf-check`, loaded via `--static-mcp idea` or `sbx mcp load idea --sandbox`). Tools arrive through the gateway namespace and are prefixed `mcp-gateway_` (e.g. `mcp-gateway_get_symbol_info`, `mcp-gateway_execute_run_configuration`) — the bare `idea_` prefix no longer exists. Interacts with the IDE on the Windows host (requires IntelliJ running). Primary documentation source for the project itself (see lookup priority).

**Test connection (when the user wants to check the IntelliJ MCP connection) — procedure:**

1. **Query available tools**: list all tool names available in this session (the provided MCP tools).
2. **Verify and show IntelliJ operations**: among the available tools, filter for the IntelliJ MCP prefix `mcp-gateway_` and visibly list the present operations (e.g. `mcp-gateway_get_*`, `mcp-gateway_list_*`, `mcp-gateway_search_*`, `mcp-gateway_read*`, `mcp-gateway_git_status`, `mcp-gateway_search_symbol`, `mcp-gateway_get_symbol_info`, …). If no IntelliJ tools are among them → not connected: report to the user (IntelliJ must be running and the project open; host registration `sbx mcp add idea --url http://localhost:64615/stream --skip-ssrf-check`, loading via `--static-mcp idea` or `sbx mcp load idea --sandbox`).
3. **Run a read operation via IntelliJ**: call a read operation and show the result, e.g. `mcp-gateway_git_status` on the project (branch + changes) or `mcp-gateway_search_symbol` with a known class (e.g. `CamelApplication`). Use read-only tools only — write/execute ones are deny.

> **Path quirk**: `projectPath`/project parameter ALWAYS passed in Windows format (`C:/development/projects/<project>`). Linux paths (e.g. `/c/development/...`) are rejected by the IntelliJ MCP. Always include `projectPath` as soon as known.
