# MCP Gateway: Trust Boundary and Local Mitigations

**Status:** 2026-11-01 · Issues: #163,
#229 ·
Upstream: [docker/sbx-releases#585](https://github.com/docker/sbx-releases/issues/585)

## Key Statement

The sbx MCP Gateway (`mcp-gateway.docker.internal/mcp`) is the **only** way for the sandbox to reach the
host MCP servers (IntelliJ, Kubernetes, Docker). However, it is **not a sandbox boundary**:

- The `mcp-gateway_*` permission whitelist (canonical `permissions.yaml`, generated via
  `tools/mcp-curator/gen-mcp-permissions.py`) is enforced **agent-side** (OpenCode/Mammouth `permission`,
  Claude `permissions`/`settings.kit.json`, Vibe `pre_tool` hook, Pi `tool_call` extension).
- The gateway accepts the sentinel `Authorization: Bearer proxy-managed` from **any** sandbox process
  and executes the tools of **all** registered servers — including `ask`/`deny` tools. Verified (as of the review):
  the bearer is **not checked at all** — even without a header or with a wrong token, `tools/list` responds
  with `200` and the complete tool set (see `docs/operations/mcp/permissions-report.md`).
- A bash-capable agent (or prompt-injected code) can therefore bypass the whitelist via `curl` **or**
  `mcp-inspector --cli` (included in the kit, Issue #231).

The whitelist is an **agent guardrail** (protection against agent misuse/misjudgment),
not a security boundary against arbitrary code in the sandbox.

## Two Paths (and what #163 closed)

```
#163 (direct path, closed):
  sandbox process ──curl──▶ host.docker.internal:64615 ──▶ IntelliJ
  (only reachable because 64615/64342 were in permissions.network.allow)

Intended path (open, no local policy enforcement):
  agent/guest process ──MCP──▶ mcp-gateway.docker.internal/mcp
                              └─ host-side ─▶ IntelliJ / K8s / Docker
```

Evidence (local sandbox): `initialize` + `tools/list` → complete tool set (see
`docs/operations/mcp/permissions-report.md`) incl. `execute_terminal_command`,
`pods_exec`, `resources_delete`, `helm_install`, `run_container`, `build_image`; `tools/call`
`pods_list` returns real cluster data.

## What Docker Already Can Do (but is not enabled locally)

Docker describes **MCP policies** (Cedar) that are enforced host-side in the gateway **before** tool execution:

| Action | Controls |
|--------|---------|
| `register` | `sbx mcp add` (server registration) |
| `invokeTool` | tool calls |
| `invokePrimordial` | gateway meta tools (`mcp-exec`, `code-mode`, `mcp-add`, OAuth helper) |
| `readResource` / `getPrompt` | resource reads / prompts |

Default-deny, `forbid` beats `permit`. **But:** MCP policies are part of
**organization governance** (separate, paid subscription). If no org policy is active, the
gateway does **not** evaluate Cedar and allows MCP activity. According to docs, there is *no* local preset equivalent
to network policy. See upstream [#585](https://github.com/docker/sbx-releases/issues/585).

## Local Mitigations (what this kit recommends)

The following measures reduce the blast radius as long as there is no local gateway policy enforcement:

1. **Load minimally:** `--static-mcp` only with the servers actually needed. For foreign/untrusted
   prompts in particular, do **not** load Docker MCP.
2. **Restrict Kubernetes MCP:** Set `read_only = true` and reduce toolsets to `core,config` if
   no write/Helm operations are needed. For production clusters, enable `denied_resources` for
   `Secret` (Helm tools then drop out) — see
   [kubernetes-mcp-server.md](kubernetes-mcp-server.md#security-in-brief).
3. **Docker MCP only on dev hosts:** The server is host-root-equivalent (`container run -v /:/host`).
   Only register it if host Docker access is truly needed — see
   [docker-mcp-server.md](docker-mcp-server.md).
4. **Treat prompt injection as code:** Once an agent has shell + network, hosted
   MCP servers are reachable. Do not combine untrusted content (web, issues, logs, repos) with privileged
   MCP servers.
5. **Use the audit:** `sbx policy log <sandbox>`; watch upstream
   [#424](https://github.com/docker/sbx-releases/issues/424) (policy audit stream) and
   [#733](https://github.com/docker/sbx-releases/issues/733) (security posture inspection).

## Upstream Status

- [docker/sbx-releases#585](https://github.com/docker/sbx-releases/issues/585) — "Supported local way to
  disable host MCP access while retaining agent OAuth": requests a local, host-side restriction that
  also applies to **ordinary guest processes** (not just the agent tool list). Open, no
  maintainer response.
- [#612](https://github.com/docker/sbx-releases/issues/612) — MCP connectors active by default.
- Desired future development: local MCP policy preset (`sbx policy allow|deny mcp …`), local
  default-deny at the gateway, tool whitelist at registration (`--tools`), effective host-side and
  independent of the agent config.

## Related Kit Issues

- #163 — direct IntelliJ host port
  (closed: allowlist entries removed).
- #229 — gateway itself reachable via `curl`
  (this document).
- #231 — MCP Inspector CLI in the kit:
  second direct JSON-RPC client at the gateway (same residual risk class as `curl`).
