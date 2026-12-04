# Sandbox Network policy (allow-list)

The sandbox uses a **deny-by-default** network policy (authoritative source: `spec.yaml` → `permissions.network.allow`).
Only the hosts below are reachable. Any request to a host not on this list is blocked by the host proxy
(HTTP 403) and never leaves the sandbox — the attempt only wastes time and tokens.

Before making an outbound request (`curl`, `npm`, `git clone`, `websearch`, `webfetch`, ...), check
this list. Prefer whitelisted endpoints: `npx ctx7 docs` for library docs, `gh` / `api.github.com`
for GitHub, `npm` against `registry.npmjs.org`, `docker pull` against `docker.io`.

- **Agent API (Mistral Vibe)**: `api.mistral.ai`, `*.mistral.ai` (Mistral API; Key via Built-in-Service `mistral` → `MISTRAL_API_KEY`), `api.eu.mistral.ai` / `api.us.mistral.ai` (regionale Endpoints; GLM 5.3/5.2 nur global + EU), `experiments.mistral.services` (Vibe GrowthBook: Feature-Flags/Experimente)
- **Z.AI (GLM-5.3-Flash, Default-Modell)**: `api.z.ai`, `*.z.ai` (direkter OpenAI-kompatibler Provider; Key via Kit-Service `zai` → `ZAI_API_KEY`)
- **GitHub**: `github.com`, `api.github.com`, `*.github.com`, `maven.pkg.github.com` (GitHub Packages Maven), `githubusercontent.com`, `objects.githubusercontent.com`, `*.githubusercontent.com`, `dboeckli.github.io` (GitHub Pages)
- **Codeberg (Kit-Repo canonical, Forgejo Actions/CI)**: `codeberg.org`, `*.codeberg.org` — Repository/Issues/CI des Sandbox-Kits; GitHub bleibt als **Mirror** erhalten. Kit-Referenzen: `git+https://codeberg.org/dboeckli/opencode-sandbox-kit.git`
- **Docs / Context7**: `context7.com`, `*.context7.com`, `models.dev`, `registry.modelcontextprotocol.io` (MCP-Registry), `glama.ai`, `*.glama.ai` (Glama MCP-Directory), `docs.mistral.ai` (Mistral-Modell-/API-Doku), `docs.camunda.org`, `docs.cibseven.org`, `docs.operaton.org` (Camunda-/Cibseven-/Operaton-Doku)
- **JetBrains Help + Marketplace + YouTrack**: `jetbrains.com`, `www.jetbrains.com`, `plugins.jetbrains.com`, `youtrack.jetbrains.com` (IntelliJ HTTP-Client Feature-Doku, z. B. `www.jetbrains.com/help/idea/http-response-handler-examples.html`; Plugin-Changelogs, z. B. MCP Server 26071; Issue-Recherche, z. B. IJPL MCP-Server)
- **Package registries**: `registry.npmjs.org`, `dlcdn.apache.org`, `archive.apache.org`, `camel.apache.org`, `*.camel.apache.org`, `maven.org`, `repo1.maven.org`, `*.maven.org`, `spring.io`, `repo.spring.io`, `*.spring.io`, `start.spring.io`
- **Node.js**: `nodejs.org` (Node 24 LTS Tarball — npm CLIs wie renovate >=43 benötigen Node ^24.11)
- **Docker / Kubernetes**: `docker.io`, `*.docker.io`, `docker.com`, `*.docker.com`, `download.docker.com`, `dl.k8s.io`, `get.helm.sh`
- **Zusätzliche Container-Registries**: `docker.elastic.co` (Elasticsearch/Kibana/Filebeat/APM), `docker-auth.elastic.co` (Elastic Token-Auth), `cr.jaegertracing.io` (Jaeger), `ghcr.io` (GitHub Packages)
- **Private Maven- & Helm-Repos**: `repo.repsy.io` (Maven + Helm-OCI + Docker), `jitpack.io`, `artifacts.cibseven.org`, `artifacts.camunda.com`, `packages.scm-manager.org`
- **Cloudsmith**: `api.cloudsmith.io` (Artifact-Hosting API), `upload.cloudsmith.io` (Package-Upload), `docker.cloudsmith.io` (OCI-Registry), `helm.oci.cloudsmith.io` (Helm-OCI-Registry), `dl.cloudsmith.io` (OCI-Blob-Download/CDN), `docs.cloudsmith.com` (Doku-Website), `cloudsmith.com`/`www.cloudsmith.com` (Website/Pricing); API-Doku via Context7 (`npx ctx7 docs /cloudsmith-io/cloudsmith-api <query>`, z. B. FilesApi/Upload)
- **Cloudflare R2**: `**/*.r2.cloudflarestorage.com` (Object Storage; Multi-Level-Wildcard — Blob-Host ist z. B. `docker-registry-production.<hash>.r2.cloudflarestorage.com`)
- **Liberica JDK**: `api.bell-sw.com` (Renovate Versions-API)
- **Ubuntu apt (http, Port 80)**: `archive.ubuntu.com`, `security.ubuntu.com`, `ports.ubuntu.com` (arm64)
- **MongoDB apt (Helm-Test-Pod)**: `repo.mongodb.org`
- **Python / PyPI**: `pypi.org`, `files.pythonhosted.org`
- **Skills CLI**: `add-skill.vercel.sh` (Install), `www.skills.sh` (Registry/Website: Update-/Metadaten-Checks des `skills`-CLI)
- **Web search (last resort)**: `*.exa.ai`
- **Stack Overflow API**: `api.stackexchange.com` (Fallback-Quelle bei spezifischen Fehlermeldungen)
- **SonarCloud**: `sonarcloud.io`, `*.sonarcloud.io` (Web-API für CI-Ergebnis-Abfragen: Quality Gate, Issues, Measures, Coverage; Token als `Authorization: Bearer`)
- **IntelliJ MCP (Windows host)**: reachable **only through the sbx MCP gateway** (`mcp-gateway.docker.internal`; host registration `sbx mcp add idea --url http://localhost:64615/stream`). The direct host ports `64615`/`64342` are deliberately **not** allow-listed (proxy → HTTP 403) so the sandbox cannot bypass the `mcp-gateway_*` permission whitelist / run-config guard (issue #163).
- **Elastic REST-APIs (ELK-Stack, Docker Compose im Host-Docker)**: `localhost:9200`, `127.0.0.1:9200`, `host.docker.internal:9200` (Elasticsearch REST-API), `localhost:5601`, `127.0.0.1:5601`, `host.docker.internal:5601` (Kibana UI + REST-API), `localhost:8200`, `127.0.0.1:8200`, `host.docker.internal:8200` (APM Server OTLP-HTTP-Intake)
- **Elastic REST-APIs (Docker Desktop Kubernetes, NodePort → localhost)**: `localhost:30920`, `127.0.0.1:30920` (Elasticsearch), `localhost:30561`, `127.0.0.1:30561` (Kibana), `localhost:30820`, `127.0.0.1:30820` (APM Server)

- **Status pages**: `githubstatus.com`, `www.githubstatus.com`, `azure.status.microsoft`, `status.azure.com`, `status.docker.com`, `dockerstatus.com`, `www.dockerstatus.com`, `status.maven.org`, `status.sonatype.com`, `status.npmjs.org`, `status.python.org`, `cloudflarestatus.com`, `www.cloudflarestatus.com`, `status.codeberg.org` (offizielle Dienst-Statusseiten)

Not reachable (blocked): Anthropic, telemetry, and any other host not on this list.
