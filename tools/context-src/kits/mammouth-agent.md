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
This sandbox is provisioned by the mammouth-agent kit. The following tools are installed and available:

## Mammouth Code docs

Mammouth Code is not in Context7 (no `/mammouth-ai/code` library). Use the official docs at
**https://info.mammouth.ai/docs/mammouth-code** for Mammouth-specific behavior (installation, update/uninstall,
`mammouth -c`, model effort levels via `Ctrl+P`/`Ctrl+T`). The API docs live at
**https://info.mammouth.ai/docs/api-quick-start**. Since Mammouth Code is an OpenCode fork, OpenCode docs
(`npx ctx7 docs /anomalyco/opencode <query>` or `/websites/opencode_ai`) apply for CLI/configuration details.

## IntelliJ IDEA MCP

The IntelliJ MCP server runs on the Windows host and is exposed through the sbx MCP gateway (`mcp-gateway`, host
registration: `sbx mcp add idea --url http://localhost:64615/stream --skip-ssrf-check`; loaded via `--static-mcp idea`
or `sbx mcp load idea --sandbox`). Tools arrive through the gateway and are prefixed `mcp-gateway_` (e.g.
`mcp-gateway_analyze_calls`, `mcp-gateway_execute_run_configuration`) — the direct `idea_` prefix no longer exists.
Mammouth is **not** an sbx agent integration, so `sbx` does not inject the gateway client: the kit declares it
itself (`mcp` block in `~/.config/mammouth/opencode.jsonc` → `http://mcp-gateway.docker.internal/mcp`, Issue #139).
Without that block no `mcp-gateway_*` tool reaches the agent, even when `mcp-check.sh` reports the gateway as OK.
Exposed via a **permission-whitelist** in `~/.config/mammouth/opencode.jsonc` (Deny-by-Default, nur lesende
Operationen erlaubt): `mcp-gateway_get_*`, `mcp-gateway_list_*`, `mcp-gateway_search_*`, `mcp-gateway_read*`,
`mcp-gateway_generate_*`, `mcp-gateway_xdebug_get_*`, `mcp-gateway_xdebug_list_*` sowie einzeln
`mcp-gateway_analyze_calls`, `mcp-gateway_git_status`, `mcp-gateway_lint_files`,
`mcp-gateway_fetch_query_result`, `mcp-gateway_preview_table_data`,
`mcp-gateway_test_database_connection`, `mcp-gateway_introspect_schema`, `mcp-gateway_run_inspection_kts`,
`mcp-gateway_validate_inspection_kts`, `mcp-gateway_build_project` (kompiliert das Projekt im IntelliJ — bewusst
erlaubt, ohne ask), `mcp-gateway_open_file_in_editor` (öffnet Dateien im IntelliJ-Editor — bewusst erlaubt, ohne ask)
sowie die K8s-Read-only-Tools des host-seitigen Kubernetes-MCP-Servers (`api_resources_list`, `events_list`, `namespaces_list`,
`nodes_log`, `nodes_stats_summary`, `nodes_top`, `pods_get`, `pods_list`, `pods_list_in_namespace`, `pods_log`,
`pods_top`, `projects_list`, `resources_get`, `resources_list`, `helm_list` — jeweils mit `mcp-gateway_`-Präfix;
siehe `docs/operations/mcp/kubernetes-mcp-server.md`; `configuration_view` bewusst gesperrt). Alle übrigen K8s-Tools
(`pods_delete`, `pods_exec`, `pods_run`, `resources_create_or_update`, `resources_delete`, `resources_scale`,
`helm_install`, `helm_uninstall`, `vm_*`, `tekton_*`, …) sind **`ask`** — On-the-fly-Freigabe pro Aufruf.
Für den lokalen Docker-MCP-Server (`docs/operations/mcp/docker-mcp-server.md`, Issue #165) tragen seit 0.8.0 **alle**
Tools das Präfix `docker_` (flacher, global eindeutiger Gateway-Namespace — `docker_events_list` kollidiert
nicht mehr mit dem `events_list` des Kubernetes-MCP). Read-only-Tools (`mcp-gateway_docker_list_*` für
containers/images/networks/volumes, `mcp-gateway_docker_fetch_container_logs`,
`mcp-gateway_docker_buildx_list`/`buildx_history`/`buildx_logs`/`buildx_du`/`buildx_inspect`,
`mcp-gateway_docker_system_df`/`system_info`/`version`/`status`, `mcp-gateway_docker_image_inspect`/`image_history`,
`mcp-gateway_docker_container_inspect`/`container_processes`/`container_stats`/`container_health`,
`mcp-gateway_docker_network_inspect`/`volume_inspect`, `mcp-gateway_docker_events_list`) sind `allow`, die
Write-Tools (`mcp-gateway_docker_run_container`, `mcp-gateway_docker_remove_container`,
`mcp-gateway_docker_build_image`, `mcp-gateway_docker_create_volume`, …) **`ask`**.
Schreibende/ausführende Tools (`mcp-gateway_apply_patch`,
`mcp-gateway_execute_terminal_command`, `mcp-gateway_execute_tool`,
`mcp-gateway_execute_sql_query`, Debugger-Steuerung, Gateway-Builtins wie `mcp-gateway_code-mode`/`mcp-gateway_mcp-exec`,
...) sind versteckt und nicht aufrufbar. `mcp-gateway_execute_run_configuration` ist nur mit Bestätigung (`ask`)
möglich; es gibt keine Run-Config-Einschränkung mehr. Use them to interact with the IntelliJ IDE on the Windows host:
navigate code, run inspections, and query the database. These tools require IntelliJ IDEA to be running on the
host with the MCP server plugin enabled.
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
> beim sbx MCP Gateway registriert) — kein offener `2375`-Port. Die Tools laufen über den Gateway und werden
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

A hook injects a `[startup-checks] ...` report (Context7, gh, Java/Maven, Docker, kubectl, helm, kafka, skills, sonar, mammouth) into the system prompt at the start of the session. MCP server + curator reachability is shown live in the **MCP & Host Systems** sidebar box (`check-infra.sh`), not in this report (issue #234). When you see it, briefly confirm the tooling status in your first reply and continue. If any check reports FAIL, mention it and suggest a fix. Do not re-run the checks yourself.
<!-- sandbox-tools -->

<!-- @fragment sandbox-environment.md -->
