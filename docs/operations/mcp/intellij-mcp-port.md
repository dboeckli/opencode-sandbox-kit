# IntelliJ MCP Server: dynamic port (IDEA 2026.2.x)

**Status:** 2026-09-07 · Research source: JetBrains YouTrack + JetBrains help docs
(`https://www.jetbrains.com/help/idea/mcp-server.html`) + JetBrains Marketplace
(`/plugin/26071-mcp-server`, xmlId `com.intellij.mcpServer`).

## Problem / observation

After updating to **IntelliJ IDEA 2026.2.2**, the MCP server no longer listens on the
previous port `64342`, but on a different port (observed: `64615`, additionally
`64616`). Restarting IDEA or the computer can change the port again — this loses
the MCP connection (gateway registration + health check are wired to a fixed port) each time.

## Official confirmation (YouTrack)

**IJPL-248682** — "External MCP clients fail to connect to SSE endpoint (localhost:64342/sse)
after updating WebStorm 2024.3.5 → 2026.1.3" (identical scenario). Reply from JetBrains support
(petar.milunovic):

> "The MCP server is disabled by default and **selects its port dynamically**. After an update,
> it may end up disabled or bound to a different port than `64342`."

→ So the port is **dynamic**; the IDE shows the current port in
**Settings → Tools → MCP Server** (client config "Copy Config"). It is not officially documented
anywhere (help docs and plugin changelog mention no port).

## Relevant YouTrack issues

| Issue | Status | Meaning |
|-------|--------|---------|
| **IJPL-207839** | Open (feature) | **"Configurable MCP Server Port Per Project"** — would solve our problem permanently (fixed/configurable port). **Watch!** |
| IJPL-242883 | Fixed (2026.2) | "Allow overriding MCP server availability and port via system property for eval purposes" — override property exists, but the name is not publicly documented |
| IJPL-204081 | Open | "MCP Server: two IDE instances cannot expose MCP port" (port collision) |
| IJPL-232015 | Open | "MCP Server: enabling from Settings doesn't persist resolved port" |
| IJPL-242651 | Open | Reference to dynamic ports; mcp-proxy scans a default range |

## Consequence for the kit

- The port must **not be treated as a fixed constant**. The kit only needs it **host-side**
  (gateway registration) and in the startup report (`mcp-idea`) — the earlier
  sandbox allowlist entries for `64342`/`64615` have been removed (issue #163), because the
  gateway connects host-side via `localhost`.
- **After every restart of IDEA / the computer:** read the port in *Settings → Tools → MCP Server*
  and adjust if necessary:
  1. Host registration: `sbx mcp rm idea` + `sbx mcp add idea --url http://localhost:<port>/stream --skip-ssrf-check`
  2. Health check: startup report/`mcp-check.sh` shows `mcp-idea:OK` again
  - No sandbox allowlist adjustment and no re-creation of the sandbox needed anymore (bonus from
    issue #163).
- As soon as **IJPL-207839** (configurable port) is available: set a fixed port → the kit can
  point to it permanently; the dynamic-port work goes away.

## Symptoms (detection)

- Startup report/`mcp-check.sh` reports `mcp-idea:FAIL` (gateway handshake failed).
- `sbx mcp inspect idea` shows the wrong/old port; the registration must point to the current
  port from *Settings → Tools → MCP Server*.
- On the host the listener is present: `Get-NetTCPConnection -State Listen | Where-Object { $_.LocalPort -ge 64000 }`
