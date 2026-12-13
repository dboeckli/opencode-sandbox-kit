# Sandbox startup checks

The startup checks run **automatically** at the start of each session:
- **OpenCode 2 (server)**: `~/.config/opencode/plugins/startup-checks/index.js` (V2 plugin API) runs the checks once at plugin load, injects the report into the session context via `ctx.session.hook("context", …)` and writes it to `~/.config/sandbox-kit/startup-checks.report`.
- **OpenCode 2 (TUI)**: `~/.config/opencode/tui-plugins/startup-checks-tui/tui.tsx`, registered in `~/.config/opencode/cli.json`, reads the report and shows a short toast when the TUI starts (`all OK` or the failing checks) and renders three session-sidebar panels: **Startup checks** (the tooling report — no `mcp-*` tokens, issue #234), **Skills** and **MCP &amp; Host Systems** (live `check-infra.sh` probes).

The actual checks live in `~/.config/sandbox-kit/run-checks.sh`. You only need to read this file or run the script manually when the automatic report is missing or a check fails.

> **V2-Sidebar (korrigiert):** Die V1-TUI (`tui.json`) entfällt, aber Sidebar-Slots gibt es in V2 weiterhin —
> nur mit Punkt-Notation und über die Claim-API: `context.ui.slot({ append: "sidebar.content", render })`
> (`SlotMap` in `@opencode/plugin/tui`; `sidebar_content` aus V1 existiert nicht). Das Kit rendert damit dieselben
> drei Panels wie das opencode-v3-Kit, statt nur den Toast zu zeigen. Ein Auto-Session-Plugin (V1) ist weiterhin
> nicht portiert — V2 startet selbst in einer Session.

`~/.config/sandbox-kit/check-infra.sh` covers the MCP servers reachable through the sbx MCP gateway via `~/.local/bin/mcp-check.sh`: `mcp-gateway` (gateway handshake succeeded), `mcp-idea` (IntelliJ tools present, detected by `get_symbol_info`), `mcp-k8s` (Kubernetes tools present, detected by `pods_list`), `mcp-docker` (Docker MCP + host daemon healthy via the read-only `docker_status` health tool, 0.13.0+; older host registrations fall back to `docker_list_containers` presence), `mcp-browser` (Playwright-MCP-Tools vorhanden, erkannt über `browser_snapshot`; host-seitig, Firefox), `mcp-client` (the agent config declares the gateway URL — without it no `mcp-gateway_*` tools reach the agent even though every probe is OK; issue #139) and `mcp-tools` (deep: `opencode mcp list` performs a real handshake through the agent's own MCP client and must report the gateway as connected; falls back to `mcp-client` when the CLI has no `mcp list` command). Since the sandbox holds **no** kubeconfig (host-side Kubernetes MCP server, issue #40) and **no** host-Docker port (local Docker MCP server, issue #165), reachability is verified with an MCP handshake (`initialize` → `notifications/initialized` → `tools/list`).
- **Curator** (`~/.local/bin/sbx-mcp-curator.mjs`, `127.0.0.1:7337`): the `mcp-curator` token shows the local curation proxy (the actual agent endpoint) with its **live** pass-through counts — `mcp-curator:OK:<advertised>:<enabled_lazy>` (e.g. `mcp-curator: OK 22`; after `curator_enable_group browser` → `OK 43 (+21 enabled)`), or `OFF` when no curator runs (headless/e2e). Per-server counters stay static from `mcp-policy.json`; only the curator line is live (issue #234).

Output format: space-separated tokens (`mcp-gateway:OK … mcp-client:OK mcp-curator:OK:22:0`), each `FAIL` per component (the deep `mcp-tools` token only with `MCP_CHECK_DEEP=1`, e2e/manual). In the 10s TUI box the four MCP entries also carry **curated** per-server counters `name:STATUS:allow:ask:total:lazy` — e.g. `mcp-gateway:OK:19:3:22:103`, rendered as `mcp-gateway: OK allow:19, ask:3, Total:22 (+103 on demand)`. The counters come from `mcp-tool-counts.py`, which reads the precomputed `counts` in `~/.config/sandbox-kit/mcp-policy.json` (generated from `permissions.yaml` via the curation groups `default`/`lazy`/`never`); no gateway handshake needed (offline, fast). All probes are bounded by `timeout`. The sandbox-internal Docker daemon is part of the startup report as `docker`. Manual run:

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
