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
- Spring Boot (`/spring-projects/spring-boot`), Apache Camel (`/apache/camel`), CXF (`/websites/cxf_apache`), Commons Lang (`/websites/commons_apache_proper_commons-lang_apidocs`), HttpClient (`/apache/httpcomponents-client`), Tomcat (`/apache/tomcat`), POI (`/apache/poi`)
- Docs: `npx ctx7 docs <libraryId> <query>` — e.g. `/apache/maven`, `/spring-projects/spring-boot`

## Docker CLI

`docker` CLI is installed and connects to the isolated Docker daemon inside the sandbox microVM. Use it to build/pull/run containers. The Docker socket is not the host socket.

> **Host Docker access:** via a **local Docker MCP server** (`mcp-server-docker-dboeckli` PyPI wheel via `uvx`, registered host-side
> with the sbx MCP Gateway) — no open `2375` port. Since 0.8.0 all Docker tools carry the prefix
> `docker_` (flat gateway namespace, collision-free with the K8s `events_list`). The tools run through the gateway and are
> gated by the permission whitelist (read-only `allow`, write `ask`). See `docs/operations/mcp/docker-mcp-server.md`
> (Issue #165). Note: the whitelist is an agent guardrail, not a network boundary — the gateway itself is reachable
> from the sandbox via `curl` (residual risk, Issue #229).

Also includes the **docker compose** plugin (`/usr/local/lib/docker/cli-plugins/docker-compose`) — `docker compose up` works for projects with `compose.yaml`.
Docs: `npx ctx7 docs /docker/docs <query>` (Docker docs; also `/docker/compose`, `/dockerfile`).

**sbx CLI** (on the host via PowerShell): `--help` outputs of the pinned version offline at `~/sbx-cli.md` (kit bundle `files/home/sbx-cli.md`, version see header); commands/manuals also via `npx ctx7 docs /docker/docs <query>` (docs `main`, not the pin).

## kubectl

`kubectl` (latest stable) at `/usr/local/bin/kubectl`. No cluster is pre-configured; check `kubectl config current-context` or configure a kubeconfig as needed.
Docs: `npx ctx7 docs <libraryId> <query>` — e.g. `/kubernetes/kubectl`.

## Helm

`helm` at `/usr/local/bin/helm` (`helm4` is a symlink to the same binary). Downloads charts from OCI registries (`helm pull`, `helm push`, `helm upgrade --install`). `get.helm.sh` is in the network allowlist.
Docs: `npx ctx7 docs /helm/helm-www <query>` (Kubernetes package manager, charts).

## Kafka CLI

Apache Kafka CLI (Scala 2.13) at `/opt/kafka` — the `kafka-*.sh` scripts are wrapped into `/usr/local/bin` (`kafka-topics.sh`, `kafka-console-producer.sh`, `kafka-console-consumer.sh`, `kafka-consumer-groups.sh`, `kafka-configs.sh`, …). `dlcdn.apache.org` + `archive.apache.org` (fallback for older releases removed from dlcdn) are in the network allowlist. No broker is pre-configured; pass a bootstrap server via `--bootstrap-server host:9092` (e.g. Kafka from `docker compose` or the Docker-Desktop cluster).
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

Caveat: both bypass the agent-side `{{MCP_PREFIX}}*` permission whitelist (direct JSON-RPC, same residual risk as `curl`, Issue #229). They are debugging tools, not a permission layer — do not use them to do what the whitelist denies.

## Runtime tools / CLIs

Docs for installed runtime tools:
- **Node.js** — `/nodejs/node` (runtime, `node`, `npm exec`/`npx`)
- **npm** — `/npm/cli` (package manager)
- **Git** — `/git/htmldocs` (version control)
- **jq** — `/jqlang/jq` (JSON processor)
- **Go** — `/golang/go`
- **pip** — `/websites/pip_pypa_io_en_stable`
- **curl** — `/curl/curl`
- **GNU Make** — `/websites/gnu_software_make_manual`
- `npx ctx7 docs <libraryId> <query>` — e.g. `/nodejs/node`

> **`npm_config_bin_links` is already set globally** (`spec.yaml` → `environment.variables`, value `false`).
> No `export npm_config_bin_links=...` needed before npm or build commands — the variable is already in the
> environment; exporting it again is redundant.

## Renovate

Renovate (incl. `renovate-config-validator`) installed via global npm install; docs: `npx ctx7 docs /renovatebot/renovate <query>`. Validate config: `renovate-config-validator .github/renovate.json`.

This repository manages `.github/renovate.json` — self-hosted Renovate, executed
via `.github/workflows/renovate.yml` on GitHub runners but targeting the
canonical GitHub repo. Dependabot is no longer used.
Whenever you create, edit, or validate this configuration — or change which
tools/ecosystems it covers — ALWAYS fetch the current documentation via
Context7 first and follow it. Do not rely on training memory; the schema changes.

## Related tooling (not installed)

Not installed in the sandbox (this repo uses Renovate only), but documented via Context7:
- **Dependabot** — `/dependabot/dependabot-core` (GitHub dependency updates / security)

## Languages / formats

Docs for the languages and file formats used in this sandbox:
- **Python** — `/python/cpython` (language reference, stdlib)
- **Bash** — `/websites/devdocs_io_bash` (GNU Bash Reference Manual)
- **YAML / `.yml` / `.yaml`** — `/yaml/yaml-spec` (YAML 1.2 specification)
- **JSON / `.json`** — `/websites/json` (JSON data format); `.jsonc` (JSON with comments): `/eslint/json`

## gh (GitHub CLI)

`gh` is available and authenticated via a proxy-injected token. `gh auth status` should work. Run `gh --help` to see all commands (repo, pr, issue, release, api, auth, ...). Use it for GitHub operations (repos, PRs, issues) and as the primary source for GitHub-hosted docs and version/release information.
Docs: `npx ctx7 docs /cli/cli <query>`.

## GitHub Packages Maven

Maven builds with artifacts from GitHub Packages (`maven.pkg.github.com`) work without manual auth:
At startup the kit writes `~/.m2/settings.xml` with a `<proxies>` block (`gateway.docker.internal:3128` —
Maven must **route through the sandbox proxy**) and the server `github`
(`<password>${env.GITHUB_MAVEN_TOKEN}</password>`), and imports the proxy CA into the JDK `cacerts`. The proxy
injects the classic `github-maven` PAT as `Authorization: Bearer` on requests to `maven.pkg.github.com`
(`scheme: basic` injection is not supported by the proxy). `gh` itself continues to use the separate
`github` OAuth token. Only real Maven builds are representative — `mvn dependency:get` ignores
settings `<proxies>` (a 401 there is a false alarm).
