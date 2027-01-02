# IntelliJ MCP: Permission Whitelist


The IntelliJ MCP server runs on the Windows host and is delivered into the sandbox via the **sbx MCP Gateway**
(documented path, Issue #57): register once with `sbx mcp add idea --url http://localhost:64615/stream --skip-ssrf-check`
(SSRF guard blocks loopback; `/stream` = Streamable HTTP, not `/sse`), then set
`--static-mcp idea` when creating (or `sbx mcp load idea --sandbox` into a running sandbox). The agent configs contain
**no** direct `mcp.idea` configuration — the gateway connection (`mcp-gateway`) is created automatically by `sbx` only for
its **supported agents** (OpenCode: `~/.config/opencode/opencode.json`, Claude Code: `~/.claude.json`).
**Mammouth** is not an sbx integration and brings the `mcp` block along itself
(`mammouth-agent/files/home/.config/mammouth/opencode.jsonc`, Issue #139), **Mistral Vibe** similarly in
`~/.vibe/config.toml`. Tool prefixes:
`mcp-gateway_<tool>` (OpenCode v3/OpenCode 2/Mammouth/Mistral Vibe) or `mcp__mcp-gateway__<tool>` (Claude Code)
and `mcp__mcp_gateway__<tool>` (Pi) — the former direct
`idea_`/`mcp__idea__` prefix no longer exists.

**Path quirk:** Always pass `projectPath`/project parameters in **Windows format**
(`C:/development/projects/<project>`) — the IntelliJ MCP rejects sandbox paths such as `/c/development/...`
(the workspace is called `/c/...` in the sandbox, but `C:/...` in the IDE). The error text lists the open projects;
take the path from there. Applies to all kits (anchored identically in the always-loaded profiles and `context.md`).

**No direct host port in the sandbox:** `host.docker.internal:64615`/`:64342` (and `localhost`/`127.0.0.1`)
are deliberately **not** in `permissions.network.allow` — the proxy blocks them with HTTP 403. Otherwise any
sandbox process could bypass the `mcp-gateway_*` whitelist via `curl` (Issue #163). The
startup check therefore checks IntelliJ exclusively via the gateway (`mcp-idea`), not via a direct probe.

> **Residual risk (Issue #229):** The `mcp-gateway` itself is reachable from the sandbox via `curl`
> (`Authorization: Bearer proxy-managed`) and aggregates the tools of all servers. The whitelist
> only takes effect on **agent tool calls**, not on direct JSON-RPC — it is
> guardrails, not a sandbox boundary. K8s runs with `read_only=false`, Docker MCP is host-root-equivalent.
> The bundled MCP Inspector CLI (`mcp-inspector --cli`, Issue #231) is exactly such a direct
> JSON-RPC client — useful for debugging, but also a way around the whitelist.

Access to the IntelliJ MCP tools is restricted for **OpenCode v3, OpenCode 2, Claude Code v3,
Mammouth Code, Mistral Vibe and Pi (agent kits)** via a **whitelist** — deny-by-default, by default
only read-only operations allowed (K8s write/exec tools for OpenCode v3/OpenCode 2/Mammouth/Claude v3 can be approved via `ask`, see below).
The config exists per agent location:

- **OpenCode v3 / Mammouth** (OpenCode fork, uses the same `permission` rules and plugin hooks):
  `permission` block in `opencode-v3-agent/files/home/.config/opencode/opencode.jsonc` and
  `mammouth-agent/files/home/.config/mammouth/opencode.jsonc`: broad `"mcp-gateway_*": "deny"` first, then
  **K8s `ask` groups** (toolset prefixes `pods_*`/`resources_*`/`helm_*`/`kiali_*`/`vm_*`/`tekton_*`/`netobserv_*`/`kcp_*`)
  and finally targeted `allow` rules. **Order matters** — opencode evaluates the last matching rule
  (`findLast`), hence Deny → Ask → Allow: a K8s write/exec tool not explicitly allowed (e.g.
  `pods_delete`, `helm_install`) triggers an interactive prompt (on-the-fly approval per call), while the
  documented read-only tools remain `allow`.
- **OpenCode 2**: `permissions` **array** in `opencode2-v3-agent/files/home/.config/opencode/opencode.jsonc`
  (native V2 form: `{ action, resource, effect }`, last match wins; default when no match = `ask`). The
  `mcp.servers.mcp-gateway` block sets `codemode: false` so that the gateway tools remain on the native tool list
  and the per-tool rules apply (code mode is the V2 default).
- **Claude Code v3**: `permissions` block in `claude-v3-agent/files/home/.claude/settings.json` (+ `settings.kit.json`).
  No deny-by-default as with OpenCode, but an explicit `allow` whitelist (read-only MCP tools as
  `mcp__mcp-gateway__<tool>`), an `ask` list (K8s write/exec tools, on-the-fly approval) and a
  `deny` blocklist for the writing/executing IntelliJ tools. The profile is set to
  `defaultMode: default` (anchored in `settings.kit.json`; the `claude-entrypoint` merge secures it before
  CLI start) — **no longer** `bypassPermissions`: only this way does `permissions.ask` take effect; as a result,
  non-listed built-in tools (`Bash`/`Edit`/`Write`) now also prompt.
  Hooks + statusLine are **not** in the user `settings.json`, but in `managed-settings.json`
  under `/etc/claude-code/` (baked into the image): highest precedence, not overwritten by the template —
  avoids the race condition where the template overwrites the user `settings.json` at startup (see
  `session-start-hook-fix.md`). Double firing is avoided because `claude-v3-agent/files/home/.claude/settings.json` and
  `settings.kit.json` deliberately **no longer** contain `hooks`/`statusLine`.
- **Pi**: `~/.pi/agent/extensions/mcp-guard.ts` (Pi extension, `tool_call` hook) enforces the same
  read-only whitelist (from `permissions.yaml`); Pi has no `permission` system, hence hard `deny` instead of `ask`.
- **Mistral Vibe**: `~/.vibe/config.toml` wires up the gateway (`[[mcp_servers]]`, `transport = "streamable-http"`,
  `url = "http://mcp-gateway.docker.internal/mcp"`, static auth `Authorization: Bearer proxy-managed`) — Vibe is
  not a supported template agent; the kit brings the config along itself. The whitelist runs as a
  `pre_tool` hook (`~/.vibe/hooks.toml` → `~/.config/sandbox-kit/vibe-mcp-guard.py`), because the image starts Vibe with
  `--agent auto-approve` (approves all tool calls, bypasses the permission system). The hook matches
  `mcp-gateway_*` and allows the same read-only list; `strict = true` (fail closed).
- **Allowed / `ask` / `deny`**: the complete tool list is **not** duplicated here. The canonical source is
  `permissions.yaml` (generated via `tools/mcp-curator/gen-mcp-permissions.py`); the effective `deny` list is in
  `docs/operations/mcp/permissions-report.md`. In short: read-only tools = `allow`, K8s/Docker/IDE write/exec tools =
  `ask` (Vibe/Pi: `deny`, because they cannot prompt); `configuration_view` = `deny`. The
  K8s/Docker MCP server runs in full scope (`read_only = false`) — the policy limits the agent.
  > **Production no-go:** `denied_resources` for `Secret` is deliberately disabled in the host config
  > (otherwise the `helm` toolset breaks). As a result, `resources_get`/`resources_list` can read cluster secrets
  > incl. `.data` — development clusters only: `docs/operations/mcp/kubernetes-mcp-server.md#sicherheit-kurz`.
**MCP permission policy (one source)**: The permissions of all six kits are generated from the canonical
`tools/mcp-curator/permissions.yaml` — agent-neutral tool globs, `default: deny`, last matching rule
wins. `tools/mcp-curator/gen-mcp-permissions.py --generate` writes the six agent configs from it; `--check`
(run in `local-test-kits.py --validate-only`) fails on drift. The effective `deny` tools
are in the generated report `docs/operations/mcp/permissions-report.md` — new gateway tools appear there
(drift display). There are **no per-agent deviations** and **no run-config restriction**:
`execute_run_configuration` is `ask` everywhere (Vibe/Pi: `deny`, because they cannot prompt).

> **Prerequisite (option A, self-contained break):** Without host registration (`sbx mcp add idea …`) and without
> `--static-mcp idea`/`sbx mcp load`, no IntelliJ MCP tools are available. This is the documented
> Docker Sandboxes path (central MCP registry on the host) and the reason why the kit no longer ships a direct
> `mcp.idea` configuration. Details/verification: Issue #57.

> **Model picker favorites:** OpenCode has no config for groups/order — the sections are fixed (Favorites → Recent → Provider). The kit seeds `~/.local/state/opencode/model.json` (entrypoint + image build) so that the directly connected models appear at the top as **Favorites** (`ctrl+f` toggles; existing favorites/order are not overwritten, seed models removed via `ctrl+f` are re-added on the next start). Applies to the `opencode-v3-agent` kit (`~/.local/state/opencode/model.json`) and the `mammouth-agent` kit (`~/.local/state/mammouth/model.json`; Mammouth is an OpenCode fork with the same `{recent,favorite,variant}` schema).
> **Ordering (Mammouth):** `setup.startup` runs **after** the sandbox entrypoint — Mammouth reads `model.json` at TUI start and writes the in-memory state (without the too-late seeded favorites) back on the first model/variant switch. Therefore, in the agent kit, the seed runs **in the entrypoint** (`mammouth-entrypoint` → `seed-mammouth-model-favorites.py`, idempotent, fallback to `mammouth` for old images) and additionally at image build; the `setup.startup` hook remains for existing sandboxes. Seeding afterwards while the TUI is running shows no favorites — restart Mammouth.
>
> **Changes to `opencode.jsonc`/plugins are loaded at startup (no hot reload)** — restart
> opencode/mammouth after changes.
