## Harte Regeln (immer befolgen)

1. **Diff-Review:** Nach Änderungen **nur** `target/review/changes.patch` erzeugen (`mkdir -p target/review && git diff <base> > target/review/changes.patch`) und diese Datei in IntelliJ öffnen (`mcp-gateway_open_file_in_editor`) — keine Einzeldateien öffnen.
2. **Feature Branch:** Vor jeder Änderung einen Branch `feature/<kurzer-text>` anlegen (mit Issue: `feature/<nummer>-<max-4-wörter>`); nie direkt auf `master`/`main` committen oder pushen.
3. **Kein Auto-Commit/-Push:** `git commit`, `git push` und PR-Erstellung nur nach expliziter Zustimmung des Users; vor einem Push den Diff freigeben lassen.

## Matt-Pocock-Skills: Projekt-Konfiguration

Die Matt-Pocock-Skills (`grilling`, `triage`, `to-spec`, `to-tickets`, `implement`, …) sind im Kit installiert; ihre Projekt-Konfiguration liegt im Workspace (Projekt-Repo), nicht im Kit:
- Beim Arbeiten im Projekt prüfen: `docs/agents/issue-tracker.md`, `docs/agents/triage-labels.md`, `docs/agents/domain.md` sowie `GLOSSARY.md` / `docs/adr/`.
- **Vorhanden:** lesen und befolgen (Issue-Tracker-Kommandos, Triage-Label-Mapping, Domänen-Vokabular/ADRs).
- **Fehlt:** nicht raten und **keine Dateien im Projekt-Workspace anlegen, ändern oder committen** — auf das fehlende Setup hinweisen; `setup-matt-pocock-skills` nur auf ausdrücklichen Wunsch des Users ausführen (die erzeugten Dateien sind Projekt-Doku und müssen dort bewusst unter Source Control gestellt werden).
- Bei Konflikt gelten die Kit-Hard-Rules; das Projekt-Setup ergänzt sie nur.

<!-- context7 -->
Use the Context7 CLI (`npx ctx7`) to fetch current documentation whenever the user asks about a library, framework, SDK, API, CLI tool, or cloud service — even well-known ones like React, Next.js, Prisma, Express, Tailwind, Django, or Spring Boot. This includes API syntax, configuration, version migration, library-specific debugging, setup instructions, and CLI tool usage. Use even when you think you know the answer — your training data may not reflect recent changes. Prefer this over web search for library docs.

Run `npx ctx7 --help` to see all available commands (login, setup, library, docs, upgrade, ...).

Do not use for: refactoring, writing scripts from scratch, debugging business logic, code review, or general programming concepts.

## Steps

1. Run `npx ctx7 docs <libraryId> <query>` where `<libraryId>` is the library ID in `/org/project` format (e.g. `/facebook/react`) and `<query>` is what to look up in the library's documentation
2. If you don't know the exact library ID, first run `npx ctx7 library "<library name>" "<what to look up>"` to find the best match
3. Pick the best match (ID format: `/org/project`) by: exact name match, description relevance, code snippet count, source reputation (High/Medium preferred), and benchmark score (higher is better). Use version-specific IDs when the user mentions a version
4. Scope each query to a single concept. If the question spans multiple distinct concepts (e.g. routing and auth and caching), make a separate `ctx7 docs` call per concept, unless the question is about how the concepts interact
5. Answer using the fetched docs
<!-- context7 -->

## Diff-Review in IntelliJ (Pflicht)

Nach Änderungen **nur** den Diff als **Patch-Datei** in IntelliJ öffnen — die einzelnen geänderten Dateien
werden nicht mehr zusätzlich geöffnet (der MCP-Server hat kein Diff-Tool; `mcp-gateway_open_file_in_editor`
auf eine `.patch`-Datei liefert den Diff-View):

- Verzeichnis `target/review/` im Projekt (liegt unter dem gitignorierten `target/`).
- `mkdir -p target/review && git diff <base> > target/review/changes.patch` (`<base>` z. B. `master...HEAD`, sonst `git diff`/`git diff HEAD`).
- Danach **nur** `target/review/changes.patch` mit `mcp-gateway_open_file_in_editor` oeffnen.

## Git commits (Nachfragen-Pflicht)

Mache **niemals unaufgefordert Commits**: `git commit`, `git push`, PR-Erstellung und ähnliche Git-Operationen nur mit expliziter Zustimmung des Users ausführen. Ansonsten Änderungen stehen lassen und am Ende den User fragen, ob ein Commit erstellt werden soll.

## Feature Branches (Pflicht)

Bei **jeder Änderung** in einem Git-Repository immer **zuerst einen Feature Branch anlegen** (falls noch nicht
vorhanden), dessen Name mit `feature/` beginnt (z. B. `feature/mein-feature`). Direktes Committen auf `master`/`main`
ist nicht erlaubt. Nach Änderungen den Feature Branch committen/pushen und den User fragen, ob ein PR erstellt
werden soll.

Das gilt nur für Branches, die **der Agent selbst anlegt**. Branches, die **Renovate** (`renovate/…`) oder
**Dependabot** (`dependabot/…`) erzeugen, sind die **Ausnahme**: nicht umbenennen, nicht löschen, nicht direkt
darauf pushen. Sollen Änderungen an einem solchen PR gemacht werden, einen eigenen `feature/…`-Branch anlegen und
einen separaten PR erstellen.

### Kein Push auf `master`/`main` (Pflicht)

Der Agent pusht **niemals** direkt auf `master`/`main` — auch nicht, wenn zuvor allgemein Commits/Pushes freigegeben wurden. Ausnahme ausschließlich: Der User verlangt den Push auf `master`/`main` **explizit** in derselben Anweisung (z. B. „push auf master"). Standard ist immer der Feature Branch + Frage nach einem PR.

### Kein Push ohne vorherige Nachfrage (Pflicht)

Jeder `git push` — auch auf einen Feature Branch — erfolgt **nur nach vorheriger, expliziter Zustimmung** des Users (pro Push, nicht pauschal für die Session). Nach dem Commit den User fragen, ob gepusht werden soll; ohne Antwort kein Push. Force-Push und `git push --no-verify` sind ebenfalls zustimmungspflichtig.

**Vor jedem Push wird der Diff präsentiert**: Patch erzeugen (`mkdir -p target/review && git diff <base> > target/review/changes.patch`) und mit `mcp-gateway_open_file_in_editor` in IntelliJ öffnen (bzw. `git diff` ausgeben). Erst nach Freigabe des Diffs wird gepusht.

### Feature Branch mit GitHub-Issue (Zusatzregel)

Gehört zu einem Feature Branch ein GitHub-Issue, gilt zusätzlich:

- **Namenskonvention:** `feature/<issue-nummer>-<kurzer-text>` — Issue-Nummer direkt nach `feature/`, danach ein
  Dash, danach ein kurzer Text mit **maximal 4 Wörtern** (z. B. `feature/66-github-packages-maven`).
- **Verdrahtung:** Der Branch wird im Issue verlinkt (Feld „Development"/Linked Branches). Am saubersten legt man
  den Branch **direkt über die GitHub-GraphQL-Mutation `createLinkedBranch`** an (`issueId` + `oid` = Base-SHA +
  `name`) — sie erstellt und verlinkt den Branch in einem Schritt. Alternativ `gh issue develop <nummer> --name <branch>`.
  **Nicht** vorher per REST/Git anlegen: `createLinkedBranch` verknüpft nur frisch angelegte Branches, sonst
  schlägt die Verknüpfung fehl (`linkedBranch: null`).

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

## Context7

Docs-as-a-service CLI for libraries/frameworks. See the `<!-- context7 -->` section above.
The Context7 CLI is authenticated via `CONTEXT7_API_KEY` (set to the `proxy-managed` placeholder in the
sandbox; the proxy replaces it with the real key on requests to `context7.com`). That gives a higher
rate limit — no extra setup needed. `echo $CONTEXT7_API_KEY` shows `proxy-managed`, never the real key.

## Skills CLI

`skills` (vercel-labs) manages reusable agent skills. Installed skills live in `~/.agents/skills/` and are auto-loaded. Manage with:
- `skills ls` / `skills ls -g` — list installed skills
- `skills add <package>` — add a skill package (e.g. `skills add -g https://github.com/dboeckli/ai-agent-skills.git`)
- `skills remove [skills]` / `skills update` — remove / update skills

Installed skills (from [dboeckli/ai-agent-skills](https://github.com/dboeckli/ai-agent-skills)):
- **camel-matrix** — generates an AsciiDoc compatibility matrix for Apache Camel Spring Boot, Spring Boot, and Apache CXF versions by running `camel-springboot-matrix.sh`. Use when asked to generate/update the Camel compatibility matrix or check Camel Spring Boot version compatibility.
- **cc-best-practices** — guidance on using Claude Code effectively (context management, verification, explore-plan-implement workflow, prompting, parallel sessions).
- **cron-schedule-planner** — builds an overview of GitHub Actions `schedule` cron expressions across repos and helps spread CPU-intensive jobs into less contended slots (collisions, intensity, Markdown report).
- **project-references** — look up conventions/patterns from GitHub repos checked out under `~/projects/referenzen/` (Helm charts, K8s manifests, Docker Compose, CI/CD). Cite the source project when adopting a pattern.
- **skill-best-practices** — guide for creating/structuring/improving SKILL.md files.

These skills are loaded automatically by the agent when a task matches their description.
Docs: `npx ctx7 docs /vercel-labs/skills <query>` (Skills CLI).

## Java / Maven

- JDK (Liberica) 25 at `/usr/local/java` (`JAVA_HOME` set), `java`, `javac`
- Maven at `/opt/maven`, `mvn`
- **Spring Boot** — `/spring-projects/spring-boot` (framework docs)
- Docs: `npx ctx7 docs <libraryId> <query>` — e.g. `/apache/maven`, `/spring-projects/spring-boot`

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

## kubectl

`kubectl` (latest stable) at `/usr/local/bin/kubectl`. No cluster is pre-configured; check `kubectl config current-context` or configure a kubeconfig as needed.
Docs: `npx ctx7 docs <libraryId> <query>` — e.g. `/kubernetes/kubectl`.

## Helm

`helm` at `/usr/local/bin/helm` (`helm4` ist ein Symlink auf dasselbe Binary). Downloads charts from OCI registries (`helm pull`, `helm push`, `helm upgrade --install`). `get.helm.sh` ist in der Network-Allowlist.
Docs: `npx ctx7 docs /helm/helm-www <query>` (Kubernetes package manager, charts).

## Kafka CLI

Apache Kafka CLI (Scala 2.13) at `/opt/kafka` — the `kafka-*.sh` scripts are wrapped into `/usr/local/bin` (`kafka-topics.sh`, `kafka-console-producer.sh`, `kafka-console-consumer.sh`, `kafka-consumer-groups.sh`, `kafka-configs.sh`, …). `dlcdn.apache.org` + `archive.apache.org` (Fallback für ältere, von dlcdn entfernte Releases) sind in der Network-Allowlist. No broker is pre-configured; pass a bootstrap server via `--bootstrap-server host:9092` (e.g. Kafka from `docker compose` or the Docker-Desktop cluster).
Docs: `npx ctx7 docs /apache/kafka <query>`.

## Bruno CLI

Bruno CLI (`bru`, `@usebruno/cli`, npm global) runs Bruno API collections headlessly: from the collection root (the dir with `bruno.json`) `bru run` runs everything, `bru run <folder>` a subfolder (e.g. `bru run reactive/beer-flow-patch --env local`). `bru import openapi --source <file-or-url> --output <dir>` converts OpenAPI specs (default output format `opencollection`; `--collection-format bru` for `.bru`). Collections are plain-text (git-friendly); keep secrets in environment variables/environment files, not in the collection. `registry.npmjs.org` is allow-listed (install/update) — the API endpoints you call must be allow-listed as well.


## MCP Inspector CLI

`@modelcontextprotocol/inspector` (npm global) ships **two** separate binaries:

- `mcp-inspector` — the Inspector CLI. Only `--cli` is usable in the sandbox (web UI/TUI need a browser resp. ports 6274/6275, unreachable here); one-shot JSON-RPC via `--method`/`--tool-name`.
- `mcpdo` — a **different**, connection-based CLI (`connect`, `tools/list`, `tools/call`, `resources/list`, `prompts/list`, …). `mcpdo --cli` does **not** exist.

```bash
# mcp-inspector: tool inventory + one tool call through the sbx MCP gateway (sentinel auth)
mcp-inspector --cli http://mcp-gateway.docker.internal/mcp --transport http \
  --header "Authorization: Bearer proxy-managed" --method tools/list --format json \
  | jq -r '.result.tools[].name'

mcp-inspector --cli http://mcp-gateway.docker.internal/mcp --transport http \
  --header "Authorization: Bearer proxy-managed" --method tools/call \
  --tool-name pods_list --tool-args-json '{}' --format json

# mcpdo: named persistent connection (non-TTY needs --connection; URL before the variadic --header)
mcpdo --connection gw connect http://mcp-gateway.docker.internal/mcp --transport http \
  --header "Authorization: Bearer proxy-managed"
mcpdo --connection gw tools/call pods_get '{"name":"my-pod","namespace":"default"}' --format json
mcpdo --connection gw disconnect
```

Exit codes (`mcp-inspector --cli`): `0` success, `3` auth required, `4` unreachable, `5` tool error
(`tool_not_found`, or a tool result with `isError: true`), `6` `--strict` schema gate. The gate fires only on
schema **errors** — warnings (e.g. `type: ["string","null"]` in output schemas) keep exit `0`. The gateway
does **not** enforce the bearer (missing/wrong `Authorization` also returns `200`, see Issue #229), so `3`
is not observable against it.

`mcpdo` finds no OS keychain here — set `MCP_INSPECTOR_SECRET_STORE=memory` to silence the fallback warning
(`file` persists tokens across its daemon processes, `memory` does not). `npx @modelcontextprotocol/inspector`
does **not** work here (`npm_config_bin_links=false` breaks the npx bin link) — use the installed binaries.

Caveat: both bypass the agent-side `mcp-gateway_*` permission whitelist (direct JSON-RPC, same residual risk as `curl`, Issue #229). They are debugging tools, not a permission layer — do not use them to do what the whitelist denies.

## Runtime tools / CLIs (docs via ctx7)

Docs for other installed runtime tools:
- **Node.js** — `/nodejs/node` (runtime, `node`, `npm exec`/`npx`)
- **npm** — `/npm/cli` (package manager)
- **Git** — `/git/htmldocs` (version control)
- **jq** — `/jqlang/jq` (JSON processor)
- **Renovate** — `/renovatebot/renovate` (dependency updates; inkl. `renovate-config-validator` — Config validieren: `renovate-config-validator .github/renovate.json`)

> **`npm_config_bin_links` ist bereits global gesetzt** (`spec.yaml` → `environment.variables`, Wert `false`).
> Kein `export npm_config_bin_links=...` vor npm- oder Build-Kommandos nötig — die Variable steht schon in der
> Umgebung; ein erneutes Exportieren ist redundant.

## Related tooling docs (not installed, docs via ctx7)

These tools are not installed in the sandbox, but their documentation is available via Context7:
- **Dependabot** — `/dependabot/dependabot-core` (GitHub dependency updates / security)

## Languages / formats (docs via ctx7)

Docs for the languages and file formats used in this sandbox:
- **Python** — `/python/cpython` (language reference, stdlib)
- **Bash** — `/websites/devdocs_io_bash` (GNU Bash Reference Manual)
- **YAML / `.yml` / `.yaml`** — `/yaml/yaml-spec` (YAML 1.2 specification)
- **JSON / `.json`** — `/websites/json` (JSON data format); `.jsonc` (JSON with comments): `/eslint/json`

## gh (GitHub CLI)

`gh` is available and authenticated via a proxy-injected token. `gh auth status` should work. Run `gh --help` to see all commands (repo, pr, issue, release, api, auth, ...). Use it for GitHub operations (repos, PRs, issues).

## GitHub Packages Maven

Maven-Builds mit Artifacts aus GitHub Packages (`maven.pkg.github.com`) funktionieren ohne manuelle Auth:
Das Kit schreibt beim Start `~/.m2/settings.xml` mit einem `<proxies>`-Block (`gateway.docker.internal:3128` —
Maven muss **durch den Sandbox-Proxy routen**) und dem Server `github`
(`<password>${env.GITHUB_MAVEN_TOKEN}</password>`), und importiert die Proxy-CA in die JDK-`cacerts`. Der Proxy
injiziert den klassischen `github-maven`-PAT als `Authorization: Bearer` bei Requests an `maven.pkg.github.com`
(`scheme: basic`-Injection wird vom Proxy nicht unterstützt). `gh` selbst nutzt weiterhin das separate
`github`-OAuth-Token. Nur echte Maven-Builds sind repräsentativ — `mvn dependency:get` ignoriert
settings-`<proxies>` (401 dort ist ein Fehlalarm).
Docs: `npx ctx7 docs /cli/cli <query>` (GitHub CLI).

## OpenCode

OpenCode is an agent CLI (and the base for Mammouth Code). For configuration of `opencode.json`, agents, skills, and MCP servers:
Docs: `npx ctx7 docs /anomalyco/opencode <query>`.

## Network policy

Deny-by-default: the sandbox only reaches hosts on this kit's network allowlist. Check `network-policy.md` (in this directory; generated from the kit descriptor `network-policy@1`) before outbound requests (`curl`, `npm`, `git clone`, web search/fetch, ...) to avoid blocked calls. Anything not on the list is blocked (HTTP 403) by the sandbox proxy (`mcp-gateway`, the "mcp-gateway Connected" entry in the MCP list).

## Stack Overflow API (optionale Fallback-Quelle)

Stack Overflow ist die **letzte Quelle** in der Abfragehierarchie (SO-1). Sie wird **nie** über
`websearch`/`webfetch` genutzt (SO-3) — nur als direkter API-Call gegen `api.stackexchange.com`.

Auslöser (SO-4) sind konkrete Fehlermuster bei **leerem Context7-Ergebnis** (und anderen
Quellen): Exception-Stacktraces, Build-Fehler, Plugin-Konflikte.

Die KI fragt den Benutzer **vor jedem API-Call explizit um Erlaubnis** (SO-2):

> «Context7 liefert keine Ergebnisse. Darf ich Stack Overflow durchsuchen?»

Erst nach Zustimmung erfolgt der Call, z. B.
`curl "https://api.stackexchange.com/2.3/search?site=stackoverflow" -H "Authorization: Bearer $STACKOVERFLOW_API_KEY"`.
Doku zur API: **lokal in `~/stackexchange-api.md`** (kompakte Endpoint-Tabelle, generische
Parameter, API-Version `api_revision`) — offline, spart Kontext. Detail-Doku (alle Parameter je
Methode) in `~/stackexchange-api-detail.md` nur bei Bedarf lesen; die Website
https://api.stackexchange.com/docs nur noch bei Unklarheiten abrufen.
Ohne registriertes Secret (`sbx secret set stackoverflow`) oder ohne Zustimmung wird der Call
nicht ausgeführt.

## SonarCloud (CI-Ergebnis-Abfragen)

Die SonarCloud-Web-API (`https://sonarcloud.io`) ist aus der Sandbox erreichbar (allow-list).
Der API-Token wird proxy-managed als `SONAR_TOKEN` gesetzt (Platzhalter `proxy-managed`;
`echo $SONAR_TOKEN` zeigt nie den echten Key). Token anlegen unter
https://sonarcloud.io/account/security, registrieren via `sbx secret set sonarcloud`.
Der Proxy injiziert `Authorization: Bearer` bei Requests an `sonarcloud.io`. Es laeuft **kein**
`sonar-scanner` in der Sandbox — nur Ergebnis-Abfrage; Scans bleiben in der CI.

Beispiele (`<key>` = SonarCloud-Projekt-Key, z. B. `dboeckli_rest-mvc`):

```bash
curl -s -H "Authorization: Bearer $SONAR_TOKEN" \
  "https://sonarcloud.io/api/qualitygates/project_status?projectKey=<key>"
curl -s -H "Authorization: Bearer $SONAR_TOKEN" \
  "https://sonarcloud.io/api/issues/search?componentKeys=<key>&resolved=false"
curl -s -H "Authorization: Bearer $SONAR_TOKEN" \
  "https://sonarcloud.io/api/measures/component?component=<key>&metricKeys=coverage,code_smells,bugs,vulnerabilities"
```

## Sonatype Central Portal (Deployment-Status)

Die Central Portal API (`https://central.sonatype.com`) und das Legacy-Nexus
(`https://oss.sonatype.org`) sind aus der Sandbox erreichbar (allow-list). Der User Token
(**Base64** aus `username:password`, erzeugen unter https://central.sonatype.com/account) wird
proxy-managed als `SONATYPE_TOKEN` gesetzt (`echo $SONATYPE_TOKEN` zeigt `proxy-managed`).
Registrieren via `sbx secret set sonatype`; das Credential-Binding fuer `central.sonatype.com`
und `oss.sonatype.org` ist noetig. Der Proxy injiziert `Authorization: Bearer`.

```bash
curl -s -H "Authorization: Bearer $SONATYPE_TOKEN" \
  "https://central.sonatype.com/api/v1/publisher/status?id=<deployment-id>"
```

## Offline documentation (Repsy)

Die Repsy-Doku (Maven/Helm/NuGet/Npm/PyPI/Cargo/Docker auf `repo.repsy.io`) ist **nicht in
Context7** verfügbar. Der Hugo-Markdown-Source liegt offline im Checkout
`~/docs/repsy-docs/` (Shallow-Clone von https://github.com/repsyio/repsy-docs, installiert via
`setup.install`).

Wenn die Repsy-Doku benötigt wird: **direkt im Markdown-Source lesen** (token-effizienter als
HTML-Parsing der Website), z. B.:

```bash
ls ~/docs/repsy-docs/content/            # maven, helm, nuget, npm, pypi, cargo, go, ruby, docker, ...
grep -r "repo.repsy.io" ~/docs/repsy-docs/content/maven/
```

Aktualisieren (falls neuere Doku erwartet wird):

```bash
git -C ~/docs/repsy-docs pull --ff-only --quiet
```

## Startup checks

A hook injects a `[startup-checks] ...` report (Context7, gh, Java/Maven, Docker, kubectl, helm, kafka, skills, sonar, mammouth) into the system prompt at the start of the session. MCP server + curator reachability is shown live in the **MCP & Host Systems** sidebar box (`check-infra.sh`), not in this report (issue #234). When you see it, briefly confirm the tooling status in your first reply and continue. If any check reports FAIL, mention it and suggest a fix. Do not re-run the checks yourself.
<!-- sandbox-tools -->

## Sandbox environment

You are running inside a Docker sandbox. The workspace is mounted at its
absolute host path. `sudo` is passwordless; use it for package installs.
Docker is available inside the sandbox; containers you start are isolated
in the microVM. The IntelliJ MCP server runs on the Windows host and is
delivered via the sbx MCP Gateway (registration `sbx mcp add idea --url
http://localhost:64615/stream`, sandbox with `--static-mcp idea`; port 64615
since IDEA 2026.2.2, previously 64342).
