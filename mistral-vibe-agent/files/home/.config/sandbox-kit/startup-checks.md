# Sandbox startup checks

The startup checks live in `~/.config/sandbox-kit/run-checks.sh`. Mistral Vibe has no
automatic session hook that injects the report into the system prompt, so run the script
manually for the tooling status:

```
bash ~/.config/sandbox-kit/run-checks.sh
```

`check-infra.sh` (MCP & Host Systems live reachability) is included for parity with the
other kits but is not wired to a TUI sidebar here; run it manually if needed:

```
bash ~/.config/sandbox-kit/check-infra.sh
```

It shows:
- **MCP servers** reachable through the sbx MCP gateway via `~/.local/bin/mcp-check.sh`:
  `mcp-gateway` (gateway handshake succeeded), `mcp-idea` (IntelliJ tools present, detected by
  `get_symbol_info`), `mcp-k8s` (Kubernetes tools present, detected by `pods_list`),
  `mcp-docker` (Docker MCP + host daemon healthy via the read-only `docker_status` health tool, 0.13.0+; older host registrations fall back to `docker_list_containers` presence), `mcp-browser` (Playwright-MCP-Tools vorhanden, erkannt über `browser_snapshot`; host-seitig, Firefox), `mcp-client` (the agent config
  declares the gateway URL — without it no `mcp-gateway_*` tools reach the agent; issue #139) and
  `mcp-tools` (deep, e2e/manual only (not in the 10s box): `<agent> mcp list` performs a real handshake through the
  agent's own MCP client; falls back to `mcp-client` when the CLI has no `mcp list`). The sandbox holds **no**
  kubeconfig (host-side Kubernetes MCP server, issue #40) and **no** host-Docker port (local
  Docker MCP server, issue #165), so reachability is verified with an MCP handshake
  (`initialize` → `notifications/initialized` → `tools/list`).
- **Curator** (`~/.local/bin/sbx-mcp-curator.mjs`, `127.0.0.1:7337`): the `mcp-curator` token shows the local curation proxy (the actual agent endpoint) with its **live** pass-through counts — `mcp-curator:OK:<advertised>:<enabled_lazy>` (e.g. `mcp-curator: OK 22`; after `curator_enable_group browser` → `OK 43 (+21 enabled)`), or `OFF` when no curator runs (headless/e2e). Per-server counters stay static from `mcp-policy.json`; only the curator line is live (issue #234).

Output format: MCP servers space-separated (`mcp-gateway:OK mcp-idea:OK mcp-k8s:OK mcp-docker:OK mcp-browser:OK mcp-client:OK` in the 10s TUI box),
each `FAIL` per component. All probes are bounded by `timeout`, so the check never hangs.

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
| 9 | Mistral Vibe | `command -v vibe` |

## Report format

```
[startup-checks] ctx7:OK gh:OK java/maven:OK docker:OK kubectl:OK helm:OK kafka:OK bruno:OK mcp-inspector:OK skills:OK sonar:OK vibe:OK
```

A check is `FAIL` when its command errors. In the first reply, briefly confirm the status and suggest fixes for any `FAIL` (e.g. missing GitHub secret, IntelliJ not running).
