# Startup Checks


Beim Start jeder Session prüft das Kit automatisch die Tooling-Verfügbarkeit
(Context7, gh, Java/Maven, Docker, kubectl, Helm, Kafka, Bruno, MCP-Inspector, Skills, SonarCloud) und zeigt den
Report als `[startup-checks] ...` an. MCP-/Curator-Status steht live in der **MCP & Host Systems**-Box (nicht im Report, Issue #234):

```
[startup-checks] ctx7:OK gh:OK java/maven:OK docker:OK kubectl:OK helm:OK kafka:OK bruno:OK mcp-inspector:OK skills:OK sonar:OK
```

- **OpenCode**: Ein Server-Plugin führt die Checks sofort beim Start aus, injiziert den Report in den
  System-Prompt und schreibt ihn nach `~/.config/sandbox-kit/startup-checks.report`. Ein TUI-Plugin
  (Auto-Session) startet direkt im Session-View, sodass die Sidebar mit den Blöcken **Startup checks**,
  **Skills** und **MCP & Host Systems** sofort sichtbar ist – ohne ersten Prompt. Der
  **MCP & Host Systems**-Block zeigt live (alle 10s, via `~/.config/sandbox-kit/check-infra.sh`) die
  **MCP-Server** über den sbx-Gateway (`~/.local/bin/mcp-check.sh`: ein MCP-Handshake → `mcp-gateway`, `mcp-idea`,
  `mcp-k8s`, `mcp-docker` (Docker-MCP + Host-Daemon-Health via `docker_status`, 0.13.0+; ältere Host-Registrierungen: Tool-Presence), `mcp-browser` (Playwright-MCP-Tools vorhanden, erkannt über `browser_snapshot`; host-seitig, Firefox), `mcp-client` (Agent-Config deklariert Gateway/Curator), `mcp-curator` (lokaler Curation-Proxy `127.0.0.1:7337`; Live-Durchlass `mcp-curator: OK <advertised>` bzw. `OK 43 (+21 enabled)`, `OFF` ohne Curator) und `mcp-tools` (deep, nur e2e/manuell via `MCP_CHECK_DEEP=1`; nicht in der 10s-Box); die Sandbox hält **keine** kubeconfig (Issue #40) und **keinen** Host-Docker-Port
  (Issue #165)). MCP-Server stehen in einer Zeile. Zusätzlich zeigt der Block je MCP-Server `allow/ask/Total` (z. B. `mcp-gateway: OK allow:<a>, ask:<b>, Total:<t>`), berechnet aus dem generierten Permission-Block + Gateway-`tools/list`; `ask` ist bei Vibe/Pi faktisch `deny`. Diese per-Server-Zähler sind statisch (Policy-Baseline aus `mcp-policy.json`); nur die `mcp-curator`-Zeile ist live. Gebounded per `timeout`.
- **Claude Code**: Ein `SessionStart`-Hook übergibt den Report als System-Message (registriert in `managed-settings.json` unter `/etc/claude-code/`).
- **Mammouth Code** (Agent-Kit): Da Fork von OpenCode, werden dieselben Server-/TUI-Plugins aus `~/.config/mammouth/plugins/` geladen.
- **Mistral Vibe** (Agent-Kit): Kein Auto-Hook (Vibe hat keinen Session-Hook für den Report) — die Checks laufen manuell; `check-infra.sh` ist nur der Parity wegen enthalten.
- **Pi** (Agent-Kit): Kein Auto-Hook (Pi hat keinen Session-Hook für den Report) — die Checks laufen manuell via `run-checks.sh`; `check-infra.sh` ist für Parität enthalten.
- **Manuell**: `bash ~/.config/sandbox-kit/run-checks.sh`
- **Referenz**: `~/.config/sandbox-kit/startup-checks.md`

Der Agent bestätigt den Status in der ersten Antwort und schlägt bei einem `FAIL` einen Fix vor.
