<!-- gateway-prefix: mcp-gateway_ -->

<!-- @fragment harte-regeln-immer-befolgen.md -->

<!-- @fragment matt-pocock-skills-projekt-konfiguration.md -->

<!-- @fragment steps.md -->

<!-- @fragment diff-review-in-intellij-pflicht.md -->

<!-- @fragment git-commits-nachfragen-pflicht.md -->

<!-- @fragment feature-branches-pflicht.md -->

## GitHub Actions: `action_required` — Build manuell freigeben (Pflicht)

Endet ein CI-Lauf nach Push/PR mit **`action_required`** (typisch: kein Job gestartet, PR-Status
„Expected — Waiting" bzw. `BLOCKED`), liegt das in der Regel an der **manuellen Freigabepflicht für
geänderte Pipelines** (`.github/workflows/*.yml` wurde im Branch/PR geändert). Den **Entwickler
darauf hinweisen, den Build im GitHub-UI manuell freizugeben** (Actions-Tab → Run → „Review" /
Approve) und die Freigabe abwarten. **Keine Workarounds** zur Umgehung der Freigabe: kein
Close/Reopen des PRs, kein Rerun über die API, kein Force-Push/Empty-Commit.

<!-- sandbox-tools -->
This sandbox is provisioned by the mistral-vibe-agent kit. The following tools are installed and available:

## Mistral Vibe docs

Mistral Vibe is available in Context7 (`npx ctx7 docs /mistralai/mistral-vibe <query>`) and on GitHub
(https://github.com/mistralai/mistral-vibe). Configuration lives in `~/.vibe/config.toml` (or `./.vibe/config.toml`);
user-level instructions in `~/.vibe/AGENTS.md`, project instructions in the project's `AGENTS.md`.
`VIBE_HOME` overrides the config directory.

The model selected at every start is pinned to **GLM-5.3-Flash**: `active_model = "glm-flash"` in `config.toml`
plus `VIBE_ACTIVE_MODEL=glm-flash` (kit `environment.variables`, env layer wins → a persisted `/model` choice does
not leak into the next launch). It is served directly by **Z.AI** through the
OpenAI-compatible `zai` provider (`[[providers]]` → `https://api.z.ai/api/paas/v4`, `ZAI_API_KEY`; `[[models]]`
`glm-flash` → `glm-5.3-flash`). The flagship **GLM-5.3** is also available directly via Z.AI (alias `glm-5.3` →
`glm-5.3`, same provider/credential; ~10x the price, stronger on agent/coding benchmarks), and **GLM-4.7-Flash**
is a free, lightweight text model (alias `glm-4.7-flash`, 200K context). None of them is available via Mistral.
The key is proxy-managed (`ZAI_API_KEY=proxy-managed`); the sandbox proxy injects the real key for `api.z.ai`.
Switch models with `/model`.
Alternative: Mistral hosts GLM 5.3 itself as `zai-glm-5-3` (alias `glm`, provider `mistral`, same
`MISTRAL_API_KEY`). Other Mistral-hosted IDs: `zai-glm-5-2`, `mistral-large-latest`, `codestral-latest`.

## IntelliJ IDEA MCP

The IntelliJ MCP server runs on the Windows host and is exposed through the sbx MCP gateway. Register it once on
the host (`sbx mcp add idea --url http://localhost:64615/stream --skip-ssrf-check`) and create the sandbox with
`--static-mcp idea` (or `sbx mcp load idea --sandbox`). Tools arrive through the gateway as `mcp-gateway_<tool>`
(e.g. `mcp-gateway_get_symbol_info`, `mcp-gateway_search_symbol`, `mcp-gateway_analyze_calls`).

The gateway is wired into Vibe via `~/.vibe/config.toml` (a `[[mcp_servers]]` entry, `transport = "streamable-http"`,
`url = "http://mcp-gateway.docker.internal/mcp"`, static auth `Authorization: Bearer proxy-managed`). Because the
image launches Vibe with `--agent auto-approve` (all tool calls approved without prompting), the read-only policy
is enforced by a `pre_tool` hook in `~/.vibe/hooks.toml` (`~/.config/sandbox-kit/vibe-mcp-guard.py`), not by the
permission prompt: read-only tools (`get_*`, `list_*`, `search_*`, `read*`, `analyze_calls`, `git_status`,
`lint_files`, …) plus the Kubernetes read-only tools (`api_resources_list`, `events_list`, `namespaces_list`, `nodes_log`,
`nodes_stats_summary`, `nodes_top`, `pods_get`, `pods_list`, `pods_list_in_namespace`, `pods_log`, `pods_top`,
`projects_list`, `resources_get`, `resources_list`, `helm_list` — `configuration_view` is blocked) are allowed;
write/execute tools and the gateway builtins (`mcp-gateway_code-mode`, `mcp-gateway_mcp-exec`,
`mcp-gateway_mcp-find`, …) are denied. `mcp-gateway_execute_run_configuration` is canonical `ask` but
denied here (no prompt). The `pre_tool` hook only supports `allow`/`deny` (no `ask`): **every** canonical
`ask` tool is denied here, so effectively only the `allow` (read-only) tools are usable — K8s write/exec
tools cannot be released on the fly in Vibe.

Use them to interact with the IntelliJ IDE on the Windows host: navigate code, run inspections, query the database.
Requires IntelliJ IDEA running on the host with the MCP server plugin enabled.
Docs: `npx ctx7 docs /websites/jetbrains_help <query>` (JetBrains product docs, general); `/jetbrains/intellij-sdk-docs` (plugin SDK), `/jetbrains/intellij-community` (platform/MCP).

**Verbindung testen (wenn der User die IntelliJ-MCP-Verbindung prüfen will) — Ablauf:**

1. **Verfügbare Tools abfragen**: alle in dieser Session verfügbaren Tool-Namen auflisten (die bereitgestellten MCP-Tools).
2. **IntelliJ-Operationen verifizieren und zeigen**: unter den verfügbaren Tools nach dem IntelliJ-MCP-Präfix `mcp-gateway_` filtern und die vorhandenen Operationen sichtbar auflisten (z. B. `mcp-gateway_get_*`, `mcp-gateway_list_*`, `mcp-gateway_search_*`, `mcp-gateway_read*`, `mcp-gateway_git_status`, `mcp-gateway_search_symbol`, `mcp-gateway_get_symbol_info`, …). Sind keine IntelliJ-Tools darunter → nicht verbunden: dem User melden (IntelliJ muss laufen und das Projekt geöffnet sein; Host-Registrierung `sbx mcp add idea --url http://localhost:64615/stream --skip-ssrf-check`, Laden via `--static-mcp idea` bzw. `sbx mcp load idea --sandbox`).
3. **Read-Operation via IntelliJ ausführen**: eine lesende Operation aufrufen und das Ergebnis zeigen, z. B. `mcp-gateway_git_status` auf dem Projekt (Branch + Änderungen) oder `mcp-gateway_search_symbol` mit einer bekannten Klasse (z. B. `CamelApplication`). Nur lesende Tools verwenden — schreibende/ausführende sind deny.

> **Pfad-Quirk**: `projectPath`/Projektparameter IMMER im Windows-Format übergeben (`C:/development/projects/<projekt>`). Linux-Pfade (z. B. `/c/development/...`) werden vom IntelliJ MCP abgelehnt. `projectPath` immer mitgeben, sobald bekannt.

<!-- @fragment context7-2.md -->

<!-- @fragment skills-cli-2.md -->

<!-- @fragment java-maven-2.md -->

## Docker CLI

`docker` CLI is installed and connects to the isolated Docker daemon inside the sandbox microVM. Use it to build/pull/run containers. The Docker socket is not the host socket.

> **Host-Docker-Zugriff:** über einen **lokalen Docker-MCP-Server** (`mcp-server-docker-dboeckli` PyPI-Wheel via `uvx`, host-seitig
> beim sbx MCP Gateway registriert) — kein offener `2375`-Port. Seit 0.8.0 tragen alle Docker-Tools das Präfix
> `docker_` (flacher Gateway-Namespace, kollisionsfrei zum K8s-`events_list`). Die Tools laufen über den Gateway und werden
> durch die Permission-Whitelist gegated (read-only `allow`, Write `ask`). Siehe `docs/operations/mcp/docker-mcp-server.md`
> (Issue #165). Hinweis: Die Whitelist ist eine Agent-Guardrail, keine Netzgrenze — der Gateway selbst ist aus
> der Sandbox per `curl` erreichbar (Restrisiko, Issue #229).

Enthält auch das **docker compose**-Plugin (`/usr/local/lib/docker/cli-plugins/docker-compose`) — `docker compose up` funktioniert für Projekte mit `compose.yaml`.
Docs: `npx ctx7 docs /docker/docs <query>` (e.g. `/docker/docs` for the Docker docs, `/docker/compose`, `/dockerfile`).

**sbx CLI** (auf dem Host via PowerShell): `--help`-Outputs der gepinnten Version offline unter `~/sbx-cli.md` (Kit-Bundle `files/home/sbx-cli.md`, Stand siehe Header); Commands/Manuels auch via `npx ctx7 docs /docker/docs <query>` (Docs-`main`, nicht der Pin).

<!-- @fragment kubectl-2.md -->

<!-- @fragment helm-2.md -->

<!-- @fragment kafka-cli-2.md -->

<!-- @fragment bruno-cli.md -->

<!-- @fragment mcp-inspector-cli.md -->

<!-- @fragment runtime-tools-clis-docs-via-ctx7.md -->

<!-- @fragment related-tooling-docs-not-installed-docs-via-ctx7.md -->

<!-- @fragment languages-formats-docs-via-ctx7.md -->

<!-- @fragment gh-github-cli-2.md -->

<!-- @fragment github-packages-maven-2.md -->

<!-- @fragment opencode.md -->

<!-- @fragment network-policy.md -->

<!-- @fragment stack-overflow-api-optionale-fallback-quelle.md -->

<!-- @fragment sonarcloud-ci-ergebnis-abfragen.md -->

<!-- @fragment sonatype-central-portal-deployment-status.md -->

<!-- @fragment offline-documentation-repsy.md -->

## Startup checks

The checks live in `~/.config/sandbox-kit/run-checks.sh` (Context7, gh, Java/Maven, Docker, kubectl,
helm, kafka, skills, vibe). MCP server + curator reachability is only shown by `bash ~/.local/bin/mcp-check.sh` / `check-infra.sh` (Vibe has no live sidebar box); the report carries no `mcp-*` tokens (issue #234). Vibe has no automatic hook that injects a report, so run it manually for the tooling
status:

```bash
bash ~/.config/sandbox-kit/run-checks.sh
```

If a check reports FAIL, mention it and suggest a fix. Details: `~/.config/sandbox-kit/startup-checks.md`.
<!-- sandbox-tools -->

<!-- @fragment sandbox-environment.md -->
