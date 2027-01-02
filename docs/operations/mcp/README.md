# Host MCP Servers


Four host-side MCP servers are delivered into the sandbox via the **sbx MCP Gateway**. The gateway client wiring
(`mcp-gateway` → `http://mcp-gateway.docker.internal/mcp`) is created automatically by `sbx` for its **supported** agents (OpenCode,
Claude Code). **Mammouth** (`mammouth-agent/files/home/.config/mammouth/opencode.jsonc`),
**Mistral Vibe** (`mistral-vibe-agent/files/home/.vibe/config.toml`, Issue #139) and **Pi**
(`pi-agent/files/home/.pi/agent/mcp.json`) bring it along in their kit config themselves.
Register once on the host side, then create the sandbox with `--static-mcp`:

| Server | Host | Registration (one-time, PowerShell) |
|--------|------|--------------------------------------|
| **IntelliJ MCP** | IntelliJ IDEA (JetBrains MCP Server, port `64615` since IDEA 2026.2.2, endpoint `/stream`) | `sbx mcp add idea --url http://localhost:64615/stream --skip-ssrf-check` |
| **Kubernetes** | `kubernetes-mcp-server` (full scope, toolsets `core,config,helm`; no sandbox credentials) | `sbx mcp add k8s --command "$env:USERPROFILE\.local\bin\kubernetes-mcp-server.exe" --args "--config,$env:USERPROFILE\.config\kubernetes-mcp-server\config.toml"` |
| **Docker** | `dboeckli/mcp-server-docker` fork as PyPI wheel (`mcp-server-docker-dboeckli` (pin see [docker-mcp-server.md](docker-mcp-server.md)): controls the host Docker daemon + Docker/Buildx introspection, **60 tools** (26 read-only, 44 without destructive), all with `docker_` prefix, list tools `format=summary\|full`, logs capped at 20 KiB, `docker_status` health probe, since 0.14.0 `docker_container_exec`/`docker_buildx_build`/prune tools with timeouts, since 0.15.0 read-only Compose inspection (`docker_compose_ps`/`_config`/`_logs`), since 0.16.0 Compose lifecycle (`up`/`down`/`pull`), network/image/container tools (`docker_network_*`, `docker_image_tag`, `docker_container_commit`/`_pause`/`_unpause`), prune filters + redaction + bounded outputs, since 0.17.0 Buildx lifecycle (`docker_buildx_create`/`_use`/`_rm`), Issue #250/#286/#303) | `sbx mcp add docker --command (Get-Command uvx).Source --args "--from,mcp-server-docker-dboeckli==<pin>,mcp-server-docker"` |
| **Browser** | Playwright MCP (`@playwright/mcp` (pin see [browser-mcp-server.md](browser-mcp-server.md)), Firefox, host-side via `npx`; accessibility snapshots instead of screenshots, `--headless --isolated`, `browser_*` tools, Issue #217) | `sbx mcp add browser --command (Get-Command npx).Source --args "-y,@playwright/mcp@<pin>,--browser,firefox,--headless,--isolated,--ignore-roots,--image-responses,omit,--output-dir,$env:LOCALAPPDATA\sbx-browser\output"` |

```powershell
sbx run ./opencode-v3-agent/ `
    --skills=off `
    --static-mcp idea,k8s,docker,browser
```

Load into a running sandbox afterwards: `sbx mcp load <name> --sandbox <sandbox-name>`. The tools appear as `mcp-gateway_<tool>` (OpenCode v3/OpenCode 2/Mammouth/Mistral Vibe), `mcp__mcp-gateway__<tool>` (Claude Code), or `mcp__mcp_gateway__<tool>` (Pi).

**Permission model:** Deny-by-default — only read-only MCP tools are `allow` (for Docker incl. `docker_list_*`/inspect/logs, Compose inspection and Buildx inspection, 26 tools); K8s/Docker write/exec tools are `ask` for OpenCode/Mammouth/Claude (approval per call), and hard `deny` for Mistral Vibe (auto-approve hook). In `permissions.yaml`, the Docker tools are split into the lazy groups `docker` (18 read-only core tools), `docker-compose` (6), `docker-buildx` (10) and `docker-write` (26 write/destructive) — enabled on demand via `curator_enable_group`. `configuration_view` is blocked (would deliver the host `kubeconfig` into the sandbox). Browser actions (`browser_*`) are `ask`, read-only `browser_snapshot`/`browser_find`/… `allow`, `browser_evaluate`/`browser_run_code_unsafe`/`browser_file_upload`/`browser_drop` `deny`.

Details: [Kubernetes MCP server](kubernetes-mcp-server.md) · [Docker MCP server (host)](docker-mcp-server.md) · [Browser MCP server (Playwright, Firefox)](browser-mcp-server.md) · [IntelliJ MCP port analysis](intellij-mcp-port.md).


## Documentation

- [Kubernetes MCP server](kubernetes-mcp-server.md)
- [Docker MCP server](docker-mcp-server.md)
- [Browser MCP server (Playwright, Firefox)](browser-mcp-server.md)
- [IntelliJ MCP port analysis](intellij-mcp-port.md)
- [MCP gateway security](mcp-gateway-security.md)
- [Permission whitelist](permissions.md)
- [Generated permission report](permissions-report.md)
