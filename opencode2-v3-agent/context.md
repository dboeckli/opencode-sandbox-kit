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

## Context7 tools reference

The full inventory of tools documented via Context7 — with their ctx7 library IDs and GitHub/docs URLs — lives in `context7-tools.md` (in this directory). Tool-specific library IDs are no longer repeated inline below.

## Documentation lookup priority

When you need current information about a library, framework, SDK, API, CLI tool, or cloud service, use this order:

1. **IntelliJ MCP** — `mcp-gateway_*` tools (`mcp-gateway_get_symbol_info`, `mcp-gateway_search_symbol`, `mcp-gateway_analyze_calls`, `mcp-gateway_read_file`) are the **primary source for the project itself**: navigate code, get quick documentation, browse external & decompiled dependencies loaded in the IDE. Use it first for project-internal questions. Requires IntelliJ IDEA running on the host and the `idea` MCP server registered/loaded (see the IntelliJ IDEA MCP section below).
2. **Context7** — `npx ctx7 docs <libraryId> <query>` (find unknown IDs via `npx ctx7 library "<name>" "<topic>"`) is the **primary source for external library, framework, SDK, API, and CLI documentation**.
3. **GitHub / `gh`** — `gh api` / `gh release` for anything hosted on GitHub and for version/release info (e.g. `gh api repos/anomalyco/opencode/releases/latest`)
4. **Web search** — `websearch` / `webfetch` only as last resort, and only against the allow-listed hosts in the network policy below.
5. **Stack Overflow API** — **letzte Quelle** bei konkreten Fehlermeldungen (Exception-Stacktraces, Build-Fehler, Plugin-Konflikte) mit leerem Context7-Ergebnis; nur als direkter API-Call gegen `api.stackexchange.com`, **nie** via `websearch`/`webfetch`. Fragt den Benutzer vor jedem Call explizit um Erlaubnis.

**Failure handling:** if IntelliJ MCP, Context7 (`npx ctx7`), or the GitHub API (`gh api`) is unavailable or fails (not running, error, not found, timeout, rate limit, 403), tell the user immediately which source failed and how the result is affected, then fall back per the steps above. Do not silently degrade.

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

## Verification

Before declaring a task done, verify it: run the project's build/test/lint commands (see the repo's `AGENTS.md`/`README`) and report the output as evidence, iterating until they pass. For non-trivial changes, use a fresh-context subagent to review the diff.

## Response style

Token-efficient responses: telegram style, no filler/pleasantries, no full-file dumps — show only changed lines/methods. Detect the project's stack from the repo; never assume a framework (e.g. Spring Boot). Full rules: `response-style.md` (in this directory).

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
This sandbox is provisioned by the opencode-sandbox-kit. The following tools are installed and available:

## IntelliJ IDEA MCP

Connected via the sbx MCP gateway (`mcp-gateway`); the IntelliJ MCP server runs on the Windows host (registered once with `sbx mcp add idea --url http://localhost:64615/stream --skip-ssrf-check`, loaded via `--static-mcp idea` or `sbx mcp load idea --sandbox`). Tools arrive through the gateway namespace and are prefixed `mcp-gateway_` (e.g. `mcp-gateway_get_symbol_info`, `mcp-gateway_execute_run_configuration`) — the bare `idea_` prefix no longer exists. Interacts with the IDE on the Windows host (requires IntelliJ running). Primary documentation source for the project itself (see lookup priority).

**Verbindung testen (wenn der User die IntelliJ-MCP-Verbindung prüfen will) — Ablauf:**

1. **Verfügbare Tools abfragen**: alle in dieser Session verfügbaren Tool-Namen auflisten (die bereitgestellten MCP-Tools).
2. **IntelliJ-Operationen verifizieren und zeigen**: unter den verfügbaren Tools nach dem IntelliJ-MCP-Präfix `mcp-gateway_` filtern und die vorhandenen Operationen sichtbar auflisten (z. B. `mcp-gateway_get_*`, `mcp-gateway_list_*`, `mcp-gateway_search_*`, `mcp-gateway_read*`, `mcp-gateway_git_status`, `mcp-gateway_search_symbol`, `mcp-gateway_get_symbol_info`, …). Sind keine IntelliJ-Tools darunter → nicht verbunden: dem User melden (IntelliJ muss laufen und das Projekt geöffnet sein; Host-Registrierung `sbx mcp add idea --url http://localhost:64615/stream --skip-ssrf-check`, Laden via `--static-mcp idea` bzw. `sbx mcp load idea --sandbox`).
3. **Read-Operation via IntelliJ ausführen**: eine lesende Operation aufrufen und das Ergebnis zeigen, z. B. `mcp-gateway_git_status` auf dem Projekt (Branch + Änderungen) oder `mcp-gateway_search_symbol` mit einer bekannten Klasse (z. B. `CamelApplication`). Nur lesende Tools verwenden — schreibende/ausführende sind deny.

> **Pfad-Quirk**: `projectPath`/Projektparameter IMMER im Windows-Format übergeben (`C:/development/projects/<projekt>`). Linux-Pfade (z. B. `/c/development/...`) werden vom IntelliJ MCP abgelehnt. `projectPath` immer mitgeben, sobald bekannt.

## Kubernetes MCP

On a sandbox started with `--static-mcp idea,k8s`, the host-side Kubernetes MCP server
(`containers/kubernetes-mcp-server`, full scope: `read_only = false`, toolsets
`core`/`config`/`helm`) is exposed through the
same sbx MCP gateway. Tools arrive as `mcp-gateway_<tool>`. The documented read-only tools — `api_resources_list`,
`pods_list`, `pods_list_in_namespace`, `pods_get`, `pods_log`, `pods_top`, `events_list`, `namespaces_list`, `nodes_log`,
`nodes_stats_summary`, `nodes_top`, `resources_list`, `resources_get`, `projects_list`, `helm_list` — are
`allow`. All other K8s tools (`pods_delete`, `pods_exec`, `pods_run`, `resources_create_or_update`,
`resources_delete`, `resources_scale`, `helm_install`, `helm_uninstall`, `vm_*`, `tekton_*`, …) are **`ask`**:
the sandbox prompts for on-the-fly approval per call (not permanently granted). `configuration_view` is
intentionally blocked (it would return the host kubeconfig incl. client certificate/key into the sandbox).
Setup: `docs/operations/mcp/kubernetes-mcp-server.md`.

## Docker MCP

On a sandbox started with `--static-mcp idea,k8s,docker,browser`, a local Docker MCP server
(PyPI `mcp-server-docker-dboeckli`, started host-side via `uvx`) is exposed through the same sbx MCP
gateway. Tools arrive as `mcp-gateway_<tool>`; since 0.8.0 every Docker tool is prefixed with `docker_`
(the gateway namespace is flat and globally unique, so `docker_events_list` no longer collides with the
Kubernetes `events_list`). Read-only tools (26) — `docker_list_containers`, `docker_list_images`,
`docker_list_networks`, `docker_list_volumes`, `docker_fetch_container_logs`, `docker_buildx_list`,
`docker_buildx_history`, `docker_buildx_logs`, `docker_buildx_du`, `docker_buildx_inspect`,
`docker_compose_ps`, `docker_compose_config`, `docker_compose_logs`,
`docker_system_df`, `docker_system_info`, `docker_version`, `docker_status`, `docker_image_inspect`, `docker_image_history`,
`docker_container_inspect`, `docker_container_processes`, `docker_container_stats`, `docker_container_health`,
`docker_network_inspect`, `docker_volume_inspect`, `docker_events_list` — are `allow`; the write/destructive tools
(34: `docker_create_container`, `docker_run_container`, `docker_recreate_container`, `docker_start_container`,
`docker_stop_container`, `docker_remove_container`, `docker_pull_image`, `docker_push_image`,
`docker_build_image`, `docker_buildx_build`, `docker_buildx_create`, `docker_buildx_use`, `docker_buildx_rm`,
`docker_compose_up`, `docker_compose_down`, `docker_compose_pull`, `docker_remove_image`,
`docker_create_network`, `docker_remove_network`, `docker_network_connect`, `docker_network_disconnect`,
`docker_network_prune`, `docker_create_volume`, `docker_remove_volume`, `docker_image_tag`,
`docker_container_commit`, `docker_container_pause`, `docker_container_unpause`, `docker_container_exec`,
`docker_system_prune`, `docker_container_prune`, `docker_image_prune`, `docker_volume_prune`,
`docker_buildx_prune`) are **`ask`** (per-call approval, not permanently granted). The Docker tools are split
into lazy curation groups (`docker` 18 read-only core, `docker-compose` 6, `docker-buildx` 10,
`docker-write` 26) — enable them via `curator_enable_group <name>`. Setup: `docs/operations/mcp/docker-mcp-server.md`.

Since 0.9.0 the list tools (`docker_list_containers`/`_images`/`_volumes`) default to `format="summary"`
(compact, no labels/nested image); pass `format="full"` for inspect-level data. Logs and attached
`docker_run_container` output are capped at the last 20 KiB (`truncated`/`bytes`); since 0.10.0
`docker_recreate_container` supports `preserve_configuration=true`. Since 0.15.0–0.17.0: Compose
inspection (`ps`/`config` with environment/build-arg redaction/`logs`), Compose lifecycle (`up`/`down`/`pull`),
Buildx builder lifecycle (`create`/`use`/`rm`), prune filters (`label`/`until`), `docker_push_image` streams
`{output, truncated, bytes}`, `docker_container_health` caps its health log at 500 characters, and
`docker_build_image`/`docker_container_exec` are destructive (absent under `--disable-destructive`/`--read-only`).

## Context7

Docs-as-a-service CLI; see the `<!-- context7 -->` section above. Authenticated via `CONTEXT7_API_KEY` (placeholder `proxy-managed`, replaced by the proxy on requests to `context7.com`) — never shows the real key.

## Skills CLI

`skills` (vercel-labs) manages reusable agent skills in `~/.agents/skills/` (auto-loaded):
- `skills ls` / `skills ls -g` — list installed skills
- `skills add <package>` — add a skill package (e.g. `skills add -g https://github.com/dboeckli/ai-agent-skills.git`)
- `skills remove [skills]` / `skills update` — remove / update skills

Installed skills (from [dboeckli/ai-agent-skills](https://github.com/dboeckli/ai-agent-skills)):
- **camel-matrix** — Camel/Spring Boot/CXF compatibility matrix via `camel-springboot-matrix.sh`
- **cc-best-practices** — effective Claude Code usage
- **cron-schedule-planner** — GitHub Actions cron schedule overview, collisions and redistribution across repos
- **project-references** — conventions from `~/projects/referenzen/`
- **skill-best-practices** — structuring SKILL.md files

## Java / Maven

- JDK (Liberica) 25 at `/usr/local/java` (`JAVA_HOME` set), `java`, `javac`
- Maven at `/opt/maven`, `mvn`
- Spring Boot, Apache Camel, CXF, Commons Lang, HttpClient, Tomcat, POI — see `context7-tools.md`

## Docker CLI

`docker` CLI is installed and connects to the isolated Docker daemon inside the sandbox microVM. Use it to build/pull/run containers. The Docker socket is not the host socket.

> **Host-Docker-Zugriff:** über einen **lokalen Docker-MCP-Server** (`mcp-server-docker-dboeckli` PyPI-Wheel via `uvx`, host-seitig
> beim sbx MCP Gateway registriert) — kein offener `2375`-Port. Die Tools laufen über den Gateway und werden
> durch die Permission-Whitelist gegated (read-only `allow`, Write `ask`). Siehe `docs/operations/mcp/docker-mcp-server.md`
> (Issue #165). Hinweis: Die Whitelist ist eine Agent-Guardrail, keine Netzgrenze — der Gateway selbst ist aus
> der Sandbox per `curl` erreichbar (Restrisiko, Issue #229).

Enthält auch das **docker compose**-Plugin (`/usr/local/lib/docker/cli-plugins/docker-compose`) — `docker compose up` funktioniert für Projekte mit `compose.yaml`.

**sbx CLI** (auf dem Host via PowerShell): `--help`-Outputs der gepinnten Version offline unter `~/sbx-cli.md` (Kit-Bundle `files/home/sbx-cli.md`, Stand siehe Header); Commands/Manuels auch via `npx ctx7 docs /docker/docs <query>` (Docs-`main`, nicht der Pin).

## kubectl

`kubectl` (latest stable) at `/usr/local/bin/kubectl`. No cluster is pre-configured; check `kubectl config current-context` or configure a kubeconfig as needed.

## Helm

Helm at `/usr/local/bin/helm`; `helm4` ist ein Symlink auf dasselbe Binary. Downloads charts from OCI registries (`helm pull`, `helm push`, `helm upgrade --install`). `get.helm.sh` ist in der Network-Allowlist.

## Kafka CLI

Apache Kafka CLI (Scala 2.13) at `/opt/kafka` — the `kafka-*.sh` scripts are wrapped into `/usr/local/bin` (`kafka-topics.sh`, `kafka-console-producer.sh`, `kafka-console-consumer.sh`, `kafka-consumer-groups.sh`, `kafka-configs.sh`, …). `dlcdn.apache.org` + `archive.apache.org` (Fallback für ältere, von dlcdn entfernte Releases) sind in der Network-Allowlist. No broker is pre-configured; pass a bootstrap server via `--bootstrap-server host:9092` (e.g. Kafka from `docker compose` or the Docker-Desktop cluster).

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

## Runtime tools / CLIs

Installed runtime CLIs — Node.js, npm, Git, jq, Go, pip, curl, GNU Make — see `context7-tools.md`.

> **`npm_config_bin_links` ist bereits global gesetzt** (`spec.yaml` → `environment.variables`, Wert `false`).
> Kein `export npm_config_bin_links=...` vor npm- oder Build-Kommandos nötig — die Variable steht schon in der
> Umgebung; ein erneutes Exportieren ist redundant.

## Renovate

Renovate (inkl. `renovate-config-validator`) via npm global installiert. Config validieren: `renovate-config-validator .github/renovate.json`.

## Related tooling (not installed)

Not installed in the sandbox, but documented via Context7: Dependabot — see `context7-tools.md`.

## Renovate (Context7 required)

This repository manages `.github/renovate.json` — self-hosted Renovate, executed
via `.github/workflows/renovate.yml` on GitHub runners but targeting the
canonical GitHub repo. Dependabot is no longer used.
Whenever you create, edit, or validate this configuration — or change which
tools/ecosystems it covers — ALWAYS fetch the current documentation via
Context7 first (see `context7-tools.md`) and follow it. Do not rely on training
memory; the schema changes.

## Languages / formats

Languages and file formats used in this sandbox (Python, Bash, YAML, JSON, JSONC) — see `context7-tools.md`.

## gh (GitHub CLI)

`gh` is available and authenticated via a proxy-injected token. `gh auth status` should work. Run `gh --help` to see all commands (repo, pr, issue, release, api, auth, ...). Use it for GitHub operations (repos, PRs, issues) and as the primary source for GitHub-hosted docs and version/release information.

## GitHub Packages Maven

Maven-Builds mit Artifacts aus GitHub Packages (`maven.pkg.github.com`) funktionieren ohne manuelle Auth:
Das Kit schreibt beim Start `~/.m2/settings.xml` mit einem `<proxies>`-Block (`gateway.docker.internal:3128` —
Maven muss **durch den Sandbox-Proxy routen**) und dem Server `github`
(`<password>${env.GITHUB_MAVEN_TOKEN}</password>`), und importiert die Proxy-CA in die JDK-`cacerts`. Der Proxy
injiziert den klassischen `github-maven`-PAT als `Authorization: Bearer` bei Requests an `maven.pkg.github.com`
(`scheme: basic`-Injection wird vom Proxy nicht unterstützt). `gh` selbst nutzt weiterhin das separate
`github`-OAuth-Token. Nur echte Maven-Builds sind repräsentativ — `mvn dependency:get` ignoriert
settings-`<proxies>` (401 dort ist ein Fehlalarm).

## OpenCode 2

This kit runs **OpenCode 2** (`@opencode/cli` 2.x); the `opencode-v3-agent` kit stays on OpenCode 1.x (`opencode-ai`). OpenCode 2 is a rewrite: native config keys (`providers`, `permissions`, `plugins`, `mcp.servers`, `policies`), plugin API `@opencode/plugin` (`Plugin.define`), and TUI settings in one global `~/.config/opencode/cli.json` (V1 `tui.json` is gone). The server config still lives in `~/.config/opencode/opencode.json(c)` and supported V1 config is normalized in memory.

For configuration of `opencode.json`, agents, skills, and MCP servers, see `context7-tools.md` and the lookup priority rules above.

Versions: do not assume the installed or latest version. Check the installed version with `opencode --version`, and always fetch the latest release from GitHub Releases via `gh api repos/anomalyco/opencode/releases/latest --jq '.tag_name'` (ctx7 does not track the CLI version). When version-specific behavior matters, also fetch the release notes via `gh api repos/anomalyco/opencode/releases/latest --jq '.body'` — note that online docs/ctx7 may describe a newer version than what is installed.

## Network policy

Deny-by-default: the sandbox only reaches hosts on this kit's network allowlist. Check `network-policy.md` (in this directory; generated from the kit descriptor `network-policy@1`) before outbound requests (`curl`, `npm`, `git clone`, web search/fetch, ...) to avoid blocked calls. Anything not on the list is blocked (HTTP 403) by the sandbox proxy (`mcp-gateway`, the "mcp-gateway Connected" entry in the MCP list).

## Startup checks

The V2 server plugin `~/.config/opencode/plugins/startup-checks/index.js` runs the checks at plugin load and injects the `[startup-checks] ...` report (Context7, gh, Java/Maven, Docker, kubectl, helm, kafka, skills, sonar) into the session context (`ctx.session.hook("context")`); the TUI part shows a short toast with the failures and renders three session-sidebar panels (Startup checks (tooling report; MCP/curator live only in the MCP & Host Systems panel, issue #234), Skills, MCP & Host Systems) via `context.ui.slot({ append: "sidebar.content", … })`. When you see it, briefly confirm the tooling status in your first reply and continue. If any check reports FAIL, mention it and suggest a fix. Do not re-run the checks yourself.
<!-- sandbox-tools -->
