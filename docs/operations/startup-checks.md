# Startup Checks


At the start of every session, the kit automatically checks tooling availability
(Context7, gh, Java/Maven, Docker, kubectl, Helm, Kafka, Bruno, MCP Inspector, skills, SonarCloud) and displays the
report as `[startup-checks] ...`. MCP/curator status is shown live in the **MCP & Host Systems** box (not in the report, Issue #234):

```
[startup-checks] ctx7:OK gh:OK java/maven:OK docker:OK kubectl:OK helm:OK kafka:OK bruno:OK mcp-inspector:OK skills:OK sonar:OK
```

Kit-specific extra checks: Mammouth additionally reports `mammouth`, Mistral Vibe `vibe`, and Pi `pi`.

- **OpenCode**: A server plugin runs the checks immediately on startup, injects the report into the
  system prompt, and writes it to `~/.config/sandbox-kit/startup-checks.report`. A TUI plugin
  (auto session) starts directly in the session view so that the sidebar with the blocks **Startup checks**,
  **Skills** and **MCP & Host Systems** is immediately visible — without a first prompt. The
  **MCP & Host Systems** block shows live (every 10s, via `~/.config/sandbox-kit/check-infra.sh`) the
  **MCP servers** via the sbx gateway (`~/.local/bin/mcp-check.sh`: one MCP handshake → `mcp-gateway`, `mcp-idea`,
  `mcp-k8s`, `mcp-docker` (Docker MCP + host daemon health; older host registrations: tool presence), `mcp-browser` (Playwright MCP tools present; host-side, Firefox), `mcp-client` (agent config declares gateway/curator), `mcp-curator` (local curation proxy `127.0.0.1:7337`; live pass-through `OK <advertised>` / `OK <advertised> (+<enabled> enabled)`, `OFF` without curator) and `mcp-tools` (deep, only e2e/manual via `MCP_CHECK_DEEP=1`; not in the 10s box); the sandbox holds **no** kubeconfig (Issue #40) and **no** host Docker port
  (Issue #165)). MCP server details/registration: [mcp/README.md](mcp/README.md). MCP servers are shown on one line. Additionally, the block shows per MCP server `allow/ask/Total` counters, computed from the generated permission block + gateway `tools/list`; for Vibe/Pi, `ask` is effectively `deny`. These per-server counters are static (policy baseline from `mcp-policy.json`; canonical permission model: [mcp/permissions.md](mcp/permissions.md)); only the `mcp-curator` line is live. Bounded via `timeout`.
- **Claude Code**: A `SessionStart` hook passes the report as a system message (registered in `managed-settings.json` under `/etc/claude-code/`).
- **Mammouth Code** (agent kit): Since it is a fork of OpenCode, the same server/TUI plugins are loaded from `~/.config/mammouth/plugins/`.
- **Mistral Vibe** (agent kit): No auto hook (Vibe has no session hook for the report) — the checks run manually; `check-infra.sh` is included only for parity.
- **Pi** (agent kit): No auto hook (Pi has no session hook for the report) — the checks run manually via `run-checks.sh`; `check-infra.sh` is included for parity.
- **Manual**: `bash ~/.config/sandbox-kit/run-checks.sh`
- **Reference**: `~/.config/sandbox-kit/startup-checks.md`

The agent confirms the status in its first response and suggests a fix on any `FAIL`.
