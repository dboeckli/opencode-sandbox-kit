## Documentation lookup priority

When you need current information about a library, framework, SDK, API, CLI tool, or cloud service, use this order:

1. **IntelliJ MCP** — `{{MCP_PREFIX}}*` tools (`{{MCP_PREFIX}}get_symbol_info`, `{{MCP_PREFIX}}search_symbol`, `{{MCP_PREFIX}}analyze_calls`, `{{MCP_PREFIX}}read_file`) are the **primary source for the project itself**: navigate code, get quick documentation, browse external & decompiled dependencies loaded in the IDE. Use it first for project-internal questions. Requires IntelliJ IDEA running on the host and the `idea` MCP server registered/loaded (see the IntelliJ IDEA MCP section below).
2. **Context7** — `npx ctx7 docs <libraryId> <query>` (find unknown IDs via `npx ctx7 library "<name>" "<topic>"`) is the **primary source for external library, framework, SDK, API, and CLI documentation**.
3. **GitHub / `gh`** — `gh api` / `gh release` for anything hosted on GitHub and for version/release info (e.g. `gh api repos/anomalyco/opencode/releases/latest`)
4. **Web search** — `websearch` / `webfetch` only as last resort, and only against the allow-listed hosts in the network policy below.
5. **Stack Overflow API** — **last resort** for concrete error messages (exception stack traces, build errors, plugin conflicts) with an empty Context7 result; only as a direct API call against `api.stackexchange.com`, **never** via `websearch`/`webfetch`. Explicitly asks the user for permission before every call.

**Failure handling:** if IntelliJ MCP, Context7 (`npx ctx7`), or the GitHub API (`gh api`) is unavailable or fails (not running, error, not found, timeout, rate limit, 403), tell the user immediately which source failed and how the result is affected, then fall back per the steps above. Do not silently degrade.

## Stack Overflow API (optional fallback source)

Stack Overflow is the **last source** in the lookup hierarchy (SO-1). It is **never** used via
`websearch`/`webfetch` (SO-3) — only as a direct API call against `api.stackexchange.com`.

Triggers (SO-4) are concrete error patterns with an **empty Context7 result** (and other
sources): exception stack traces, build failures, plugin conflicts.

Before **every API call**, the AI explicitly asks the user for permission (SO-2):

> "Context7 returns no results. May I search Stack Overflow?"

The call happens only after consent, e.g.
`curl "https://api.stackexchange.com/2.3/search?site=stackoverflow" -H "Authorization: Bearer $STACKOVERFLOW_API_KEY"`.
API docs: use the Context7 library `/websites/api_stackexchange`
(`npx ctx7 docs /websites/api_stackexchange "<endpoint or topic>"`) for endpoints,
parameters and API version; the official docs at https://api.stackexchange.com/docs
are the fallback when anything is unclear.
Without a registered secret (`sbx secret set stackoverflow`) or without consent, the call
is not executed.
