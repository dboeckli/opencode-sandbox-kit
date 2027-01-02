## Documentation lookup priority

When you need current information about a library, framework, SDK, API, CLI tool, or cloud service, use this order:

1. **IntelliJ MCP** — `mcp-gateway_*` tools (`mcp-gateway_get_symbol_info`, `mcp-gateway_search_symbol`, `mcp-gateway_analyze_calls`, `mcp-gateway_read_file`) are the **primary source for the project itself**: navigate code, get quick documentation, browse external & decompiled dependencies loaded in the IDE. Use it first for project-internal questions. Requires IntelliJ IDEA running on the host and the `idea` MCP server registered/loaded (see the IntelliJ IDEA MCP section below).
2. **Context7** — `npx ctx7 docs <libraryId> <query>` (find unknown IDs via `npx ctx7 library "<name>" "<topic>"`) is the **primary source for external library, framework, SDK, API, and CLI documentation**.
3. **GitHub / `gh`** — `gh api` / `gh release` for anything hosted on GitHub and for version/release info (e.g. `gh api repos/anomalyco/opencode/releases/latest`)
4. **Web search** — `websearch` / `webfetch` only as last resort, and only against the allow-listed hosts in the network policy below.
5. **Stack Overflow API** — **letzte Quelle** bei konkreten Fehlermeldungen (Exception-Stacktraces, Build-Fehler, Plugin-Konflikte) mit leerem Context7-Ergebnis; nur als direkter API-Call gegen `api.stackexchange.com`, **nie** via `websearch`/`webfetch`. Fragt den Benutzer vor jedem Call explizit um Erlaubnis.

**Failure handling:** if IntelliJ MCP, Context7 (`npx ctx7`), or the GitHub API (`gh api`) is unavailable or fails (not running, error, not found, timeout, rate limit, 403), tell the user immediately which source failed and how the result is affected, then fall back per the steps above. Do not silently degrade.
