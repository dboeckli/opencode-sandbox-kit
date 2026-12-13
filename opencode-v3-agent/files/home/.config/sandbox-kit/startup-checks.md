# Sandbox startup checks

The startup checks run **automatically** at the start of each session:
- **OpenCode**: a server plugin (`~/.config/opencode/plugins/startup-checks.js`) runs the checks immediately at plugin load, injects the report into the system prompt via `experimental.chat.system.transform`, and writes it to `~/.config/sandbox-kit/startup-checks.report` for the TUI sidebar plugin.
- **OpenCode TUI**: an auto-session plugin (`~/.config/opencode/plugins/auto-session.tsx`, registered in `tui.json`) creates a new session at startup and navigates directly into the session view, so the sidebar info panel is visible immediately (no first prompt needed). The `startup-checks-tui.tsx` plugin shows three blocks in that panel (`sidebar_content` slot): **Startup checks** (order 150), **Skills** (order 155, lists `~/.agents/skills/` dirs containing `SKILL.md`) and **MCP & Host Systems** (order 160, live reachability via `check-infra.sh`, refreshed every 10s).
- **Claude Code**: a `SessionStart` hook (`~/.config/sandbox-kit/run-checks-hook.sh`, registered in `managed-settings.json` under `/etc/claude-code/`) passes the report as a system message.

The actual checks live in `~/.config/sandbox-kit/run-checks.sh`. You only need to read this file or run the script manually when the automatic report is missing or a check fails.

The **MCP & Host Systems** sidebar box runs `~/.config/sandbox-kit/check-infra.sh` (live from the TUI, every 10s). It stacks each entry vertically (one per line), covering two groups:
- **MCP servers** reachable through the sbx MCP gateway via `~/.local/bin/mcp-check.sh`: `mcp-gateway` (gateway handshake succeeded), `mcp-idea` (IntelliJ tools present, detected by `get_symbol_info`), `mcp-k8s` (Kubernetes tools present, detected by `pods_list`), `mcp-docker` (Docker MCP + host daemon healthy via the read-only `docker_status` health tool, 0.13.0+; older host registrations fall back to `docker_list_containers` presence), `mcp-browser` (Playwright-MCP-Tools vorhanden, erkannt über `browser_snapshot`; host-seitig, Firefox) `mcp-client` (the agent config declares the gateway **or curator** URL — without it no `mcp-gateway_*` tools reach the agent even though every probe is OK; issue #139) and `mcp-tools` (deep, e2e/manual only (not in the 10s box): `<agent> mcp list` performs a real handshake through the agent's own MCP client and must report the gateway as connected; falls back to `mcp-client` when the CLI has no `mcp list` command). The 10s TUI box runs the fast variant (without `mcp-tools`) to avoid spawning an agent process repeatedly. Since the sandbox holds **no** kubeconfig (host-side Kubernetes MCP server, issue #40) and **no** host-Docker port (local Docker MCP server, issue #165), reachability is verified with an MCP handshake (`initialize` → `notifications/initialized` → `tools/list`).
- **Curator** (`~/.local/bin/sbx-mcp-curator.mjs`, `127.0.0.1:7337`): the `mcp-curator` token shows the local curation proxy (the actual agent endpoint) with its **live** pass-through counts — `mcp-curator:OK:<advertised>:<enabled_lazy>` (e.g. `mcp-curator: OK 22`; after `curator_enable_group browser` → `OK 43 (+21 enabled)`), or `OFF` when no curator runs (headless/e2e). Per-server counters stay static from `mcp-policy.json`; only the curator line is live (issue #234).

Output format: MCP servers space-separated, each `FAIL` per component. In the 10s TUI box the four MCP entries also carry the **curated** counters `name:STATUS:allow:ask:total:lazy` — e.g. `mcp-gateway:OK:19:3:22:103 mcp-idea:OK:19:3:22:36 mcp-k8s:OK:0:0:0:23 mcp-docker:OK:0:0:0:44 mcp-browser:OK:0:0:0:68 mcp-client:OK` — rendered as `mcp-gateway: OK allow:19, ask:3, Total:22 (+103 on demand)`. The counters come from `mcp-tool-counts.py`, which reads the precomputed `counts` in `~/.config/sandbox-kit/mcp-policy.json` (generated from `permissions.yaml` via the curation groups `default`/`lazy`/`never`): `allow`/`ask`/`total` = tools **advertised by default** (`allow` = usable without a prompt, `ask` = on-the-fly approval, Vibe/Pi would deny these), `lazy` = tools available on demand via `curator_enable_group` (debugger/db/inspections/k8s/docker/browser). No gateway handshake is needed for the counters (offline, fast). The startup report carries **no** `mcp-*` tokens (issue #234); run `MCP_CHECK_DEEP=1 bash ~/.local/bin/mcp-check.sh` for the deep `mcp-tools` handshake (e2e/manual). All probes are bounded by `timeout`, so the box never hangs. The sandbox-internal Docker daemon is **not** shown here (it is part of the startup report as `docker`). Manual run:

```
bash ~/.config/sandbox-kit/check-infra.sh
```

## Manual run

```
bash ~/.config/sandbox-kit/run-checks.sh
```

> **Hinweis (Issue #57 / #163):** IntelliJ MCP wird **nur über den sbx MCP Gateway** geprüft
> (`mcp-idea:OK` im TUI *MCP & Host Systems*-Check / `mcp-check.sh`). Ein direkter Host-Port-Probe (`host.docker.internal:64615`/`:64342`)
> ist bewusst **nicht** erlaubt (Proxy → HTTP 403), damit der Agent die `mcp-gateway_*`-Whitelist
> nicht per `curl` umgehen kann. Host-Registrierung:
> `sbx mcp add idea --url http://localhost:64615/stream --skip-ssrf-check` + Sandbox mit
> `--static-mcp idea` (bzw. `sbx mcp load idea --sandbox`).

## Checks

| # | Check | Command |
|---|-------|---------|
| 1 | Context7 | `npx ctx7 --help` |
| 3 | gh CLI | `gh auth status` |
| 4 | Java / Maven | `java -version` and `mvn -version` |
| 5 | Docker CLI | `docker version` (isolated daemon in the microVM) |
| 6 | kubectl | `kubectl version --client` (CLI only; no kubeconfig in the sandbox) |
| 6b | — | MCP reachability moved to the TUI **MCP & Host Systems** box (`check-infra.sh`/`mcp-check.sh`); the startup report carries no `mcp-*` tokens (issue #234). |
| 7 | Helm | `helm version` |
| 7b | Kafka CLI | `kafka-topics.sh --version` |
| 7c | Bruno CLI | `bru --version` (pinned `@usebruno/cli`) |
| 7d | MCP Inspector CLI | `command -v mcp-inspector` (pinned `@modelcontextprotocol/inspector`) |
| 8 | Skills | `skills ls -g` |

## Report format

```
[startup-checks] ctx7:OK gh:OK java/maven:OK docker:OK kubectl:OK helm:OK kafka:OK bruno:OK mcp-inspector:OK skills:OK sonar:OK
```

A check is `FAIL` when its command errors. In the first reply, briefly confirm the status and suggest fixes for any `FAIL` (e.g. missing GitHub secret, IntelliJ not running).
