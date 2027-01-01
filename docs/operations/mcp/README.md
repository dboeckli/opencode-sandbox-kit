# Host MCP Servers


Vier host-seitige MCP-Server werden über den **sbx MCP Gateway** in die Sandbox geliefert. Die Gateway-Client-Verdrahtung
(`mcp-gateway` → `http://mcp-gateway.docker.internal/mcp`) legt `sbx` für seine **unterstützten** Agenten (OpenCode,
Claude Code) automatisch an. **Mammouth** (`mammouth-agent/files/home/.config/mammouth/opencode.jsonc`),
**Mistral Vibe** (`mistral-vibe-agent/files/home/.vibe/config.toml`, Issue #139) und **Pi**
(`pi-agent/files/home/.pi/agent/mcp.json`) bringen sie in ihrer Kit-Config selbst mit.
Einmalig host-seitig registrieren, dann die Sandbox mit `--static-mcp` erzeugen:

| Server | Host | Registrierung (einmalig, PowerShell) |
|--------|------|--------------------------------------|
| **IntelliJ MCP** | IntelliJ IDEA (JetBrains MCP Server, Port `64615` seit IDEA 2026.2.2, Endpoint `/stream`) | `sbx mcp add idea --url http://localhost:64615/stream --skip-ssrf-check` |
| **Kubernetes** | `kubernetes-mcp-server` (voller Umfang, Toolsets `core,config,helm`; keine Sandbox-Credentials) | `sbx mcp add k8s --command "$env:USERPROFILE\.local\bin\kubernetes-mcp-server.exe" --args "--config,$env:USERPROFILE\.config\kubernetes-mcp-server\config.toml"` |
| **Docker** | `dboeckli/mcp-server-docker`-Fork als PyPI-Wheel (`mcp-server-docker-dboeckli` (Pin siehe [docker-mcp-server.md](docker-mcp-server.md)): steuert den Host-Docker-Daemon + Docker-/Buildx-Introspektion, **60 Tools** (26 read-only, 44 ohne destruktive), alle mit `docker_`-Präfix, Listen-Tools `format=summary\|full`, Logs auf 20 KiB gekappt, `docker_status`-Health-Probe, seit 0.14.0 `docker_container_exec`/`docker_buildx_build`/Prune-Tools mit Timeouts, seit 0.15.0 read-only Compose-Inspektion (`docker_compose_ps`/`_config`/`_logs`), seit 0.16.0 Compose-Lifecycle (`up`/`down`/`pull`), Netzwerk-/Image-/Container-Tools (`docker_network_*`, `docker_image_tag`, `docker_container_commit`/`_pause`/`_unpause`), Prune-Filter + Redaction + bounded Outputs, seit 0.17.0 Buildx-Lifecycle (`docker_buildx_create`/`_use`/`_rm`), Issue #250/#286/#303) | `sbx mcp add docker --command (Get-Command uvx).Source --args "--from,mcp-server-docker-dboeckli==<pin>,mcp-server-docker"` |
| **Browser** | Playwright MCP (`@playwright/mcp` (Pin siehe [browser-mcp-server.md](browser-mcp-server.md)), Firefox, host-seitig via `npx`; Accessibility-Snapshots statt Screenshots, `--headless --isolated`, `browser_*`-Tools, Issue #217) | `sbx mcp add browser --command (Get-Command npx).Source --args "-y,@playwright/mcp@<pin>,--browser,firefox,--headless,--isolated,--ignore-roots,--image-responses,omit,--output-dir,$env:LOCALAPPDATA\sbx-browser\output"` |

```powershell
sbx run ./opencode-v3-agent/ `
    --skills=off `
    --static-mcp idea,k8s,docker,browser
```

Nachträglich in eine laufende Sandbox laden: `sbx mcp load <name> --sandbox <sandbox-name>`. Die Tools erscheinen als `mcp-gateway_<tool>` (OpenCode v3/OpenCode 2/Mammouth/Mistral Vibe), `mcp__mcp-gateway__<tool>` (Claude Code) bzw. `mcp__mcp_gateway__<tool>` (Pi).

**Permission-Modell:** Deny-by-default — nur lesende MCP-Tools sind `allow` (bei Docker inkl. `docker_list_*`/Inspect/Logs, Compose-Inspektion und Buildx-Inspektion, 26 Tools); K8s-/Docker-Schreib-/Exec-Tools sind bei OpenCode/Mammouth/Claude `ask` (Freigabe pro Aufruf), bei Mistral Vibe hart `deny` (auto-approve-Hook). Die Docker-Tools sind in `permissions.yaml` in die lazy-Gruppen `docker` (18 read-only Kern-Tools), `docker-compose` (6), `docker-buildx` (10) und `docker-write` (26 Write/Destruktive) aufgeteilt — per `curator_enable_group` on demand. `configuration_view` ist gesperrt (würde die Host-`kubeconfig` in die Sandbox liefern). Browser-Aktionen (`browser_*`) sind `ask`, read-only `browser_snapshot`/`browser_find`/… `allow`, `browser_evaluate`/`browser_run_code_unsafe`/`browser_file_upload`/`browser_drop` `deny`.

Details: [Kubernetes-MCP-Server](kubernetes-mcp-server.md) · [Docker-MCP-Server (Host)](docker-mcp-server.md) · [Browser-MCP-Server (Playwright, Firefox)](browser-mcp-server.md) · [IntelliJ MCP Port-Analyse](intellij-mcp-port.md).


## Documentation

- [Kubernetes MCP server](kubernetes-mcp-server.md)
- [Docker MCP server](docker-mcp-server.md)
- [Browser MCP server (Playwright, Firefox)](browser-mcp-server.md)
- [IntelliJ MCP port analysis](intellij-mcp-port.md)
- [MCP gateway security](mcp-gateway-security.md)
- [Permission whitelist](permissions.md)
- [Generated permission report](permissions-report.md)
