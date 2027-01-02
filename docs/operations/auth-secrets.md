# Authentication and Secrets

> **`sbx secret` (v0.38+):** The `-g` flag on `sbx secret set` has been removed — service secrets are **global** by default,
> the service is a positional argument (`sbx secret set github`). Use `--sandbox <name>` to scope them.
> Kit-declared services (context7/deepseek/openrouter/mammouth/mistral/zai/github-maven) work identically. Third-party v2 kits additionally need
> a **credential binding** per service (`%APPDATA%\sbx\credentials.yaml`; interactive on first run).

| Service | Secret | Command | Needed for |
|---------|--------|---------|------------|
| GitHub | Personal token (`opencode-sandbox-kit-github-token`) | `sbx secret set github -t "<token>"` | `gh` CLI |
| GitHub Packages Maven | Classic PAT, `read:packages` scope | `sbx secret set github-maven -t "<pat>"` | Maven builds with GitHub Packages dependency |
| Anthropic | Anthropic API key | `sbx secret set anthropic` | Claude Code v3 |
| Mammouth | Mammouth API key | `sbx secret set mammouth` | Mammouth Code |
| Mistral | Mistral API key (built-in service) | `sbx secret set mistral` | Mistral Vibe, OpenCode + Mammouth (Mistral-hosted GLM `zai-glm-5-3`) |
| Z.AI | Z.AI API key | `sbx secret set zai` | OpenCode, Mammouth, Mistral Vibe (GLM-5.3-Flash/GLM-5.3/GLM-4.7-Flash) |
| DeepSeek | DeepSeek API key | `sbx secret set deepseek` | OpenCode + Mammouth, Pi (default model `deepseek-flash`) |
| OpenRouter | OpenRouter API key | `sbx secret set openrouter` | OpenCode/Pi (optional) |
| Google | Google AI Studio API key | `sbx secret set google` | OpenCode (optional, `GOOGLE_GENERATIVE_AI_API_KEY`), Pi (optional, `GEMINI_API_KEY`) |
| Context7 | Context7 API key (optional) | `sbx secret set context7` | ctx7 (higher rate limit) |
| Stack Overflow | Stack Overflow API key (optional) | `sbx secret set stackoverflow` | Fallback source for error messages |
| SonarCloud | SonarCloud API token (optional) | `sbx secret set sonarcloud` | Web API for CI result queries (Quality Gate/Issues/Measures) |
| Sonatype Central | Central Portal User Token, Base64 `username:password` (optional) | `sbx secret set sonatype` | Central Portal API (deployment status) / legacy `oss.sonatype.org` |

The e2e test in GitHub Actions requires: `DOCKER_USERNAME` (repo variable) +
`DOCKER_PAT` (secret) for **`sbx login`** (Docker account session — sbx requires it to
create sandboxes). For the images, a **repo variable `IMAGE_PREFIX`** is read (full
registry prefix without image name) — default `docker.io/domboeckli`

### API Keys & Billing: Console URLs

| Service | View/create API key | Billing |
|---------|---------------------|---------|
| OpenCode Zen | https://opencode.ai/auth | https://opencode.ai/auth (credit) |
| Google Gemini | https://aistudio.google.com/apikey | https://console.cloud.google.com/billing |
| Anthropic | https://console.anthropic.com/settings/keys | https://console.anthropic.com/settings/billing |
| OpenRouter | https://openrouter.ai/settings/keys | https://openrouter.ai/settings/credits |
| DeepSeek | https://platform.deepseek.com/api_keys | https://platform.deepseek.com/top_up |
| GitHub | https://github.com/settings/tokens | — |
| Context7 | https://context7.com/dashboard | https://context7.com/dashboard |
| Stack Overflow | https://stackapps.com/applications | — |

> **Note:** OpenCode Zen and direct providers (Google, Anthropic, ...) are **separate billing**.
> The cost display in OpenCode (`$ x.xx spent`) is a **local estimate** from
> `token usage × model price` — not an actual charge. Billing happens with the respective provider
> via its key/credit.

### GitHub Authentication

For the `gh` CLI in the sandbox, create a personal GitHub token (name: `opencode-sandbox-kit-github-token`) with the
scopes `read:org`, `read:packages`, `read:project`, `read:user` and store it as a secret:

```powershell
sbx secret set github -t "<github-token>"
```

The token is injected automatically via the proxy — `gh auth status` works without further configuration.

> **Note:** For private repo access, push, or PR/issue creation, the `repo` scope is additionally
> required. It can be requested via `gh auth refresh -h github.com -s repo`.

### GitHub Packages Maven (`github-maven`)

Maven builds that resolve an artifact from **GitHub Packages** (`maven.pkg.github.com`) need a
**separate** classic PAT (scope `read:packages` only) — GitHub Packages does not accept OAuth tokens
(`gho_…`) and the `github` secret remains unchanged for `gh`/`git push`:

```powershell
# 1. Create classic PAT with read:packages scope: https://github.com/settings/tokens
# 2. Register secret
sbx secret set github-maven -t "<classic-pat-read-packages>"
```

The kit takes effect on sandbox start via startup hooks:
- `~/.m2/settings.xml` with `<proxies>` block (`gateway.docker.internal:3128`) and server `github`
  (password `${env.GITHUB_MAVEN_TOKEN}`) — Maven must **route through the sandbox proxy** for the injection to work.
- Proxy CA import into the JDK `cacerts` (Java must trust the proxy's TLS interception).

The proxy injects the real `ghp_…` token as `Authorization: Bearer <pat>` on requests to
`maven.pkg.github.com` (GitHub Packages accepts the classic PAT as Bearer; `scheme: basic` injection is
not supported by the proxy). The token never lies in the sandbox filesystem. The `credentials.yaml` binding
for the kit service `github-maven` is created automatically on first run (in CI, provision it manually in advance).

> **Verification:** Only real Maven builds (`./mvnw validate` etc.) are representative — `mvn dependency:get`
> ignores settings `<proxies>` and bypasses the injection (a 401 there is a false alarm).


### Reuse Maven Host Cache (optional)

To use the host's locally filled Maven cache (instead of downloading anew per sandbox), mount the host
`~/.m2/repository` **read-only** (no credentials, only artifacts):

```powershell
sbx run ./opencode-v3-agent/ `
    --skills=off `
    --static-mcp idea,k8s,docker `
    . `
    "C:\development\maven-repo:ro"
```

The settings.xml startup hook detects the mount (`/c/Users/<user>/.m2/repository`, `/c/*/maven-repo` or `/c/*/m2-repository`) and adds an active profile with
`<repository id="host-cache" url="file://…">` (snapshots disabled). Maven then checks: sandbox-local → host cache
(`file://`, copies locally instead of network) → real remotes (Central/GitHub Packages). Without the mount, settings.xml
remains unchanged; newly downloaded artifacts land only in the sandbox-local repo (host cache stays read-only).

### Anthropic Authentication

For Claude Code in the sandbox, the Anthropic API key is stored as a secret and managed by the proxy — the key never lies in the sandbox filesystem:

```powershell
sbx secret set anthropic
```

It is assumed that `ANTHROPIC_API_KEY` is not set as an env variable — the key is entered interactively. If an OAuth token already exists, you are prompted — overwrite with `-f`:

```powershell
sbx secret set anthropic -f
```

Verification:

```powershell
sbx secret ls   # should show "anthropic (stored)"
```

In the sandbox, `env | grep -i ANTHROPIC` should be empty, while API calls via the proxy still work.

### Mammouth Authentication

**Auth** — the API key is expected as the env variable `MAMMOUTH_API_KEY` (provider `mammouth-ai` with base URL
`https://api.mammouth.ai/v1`). The key comes from https://mammouth.ai/app/account/settings/api.

**Set secret** — there is no built-in provider as with `anthropic`/`github`. The agent kit declares
the service `mammouth` (`credentials[].apiKey` with `name: MAMMOUTH_API_KEY`). Register the key as a secret
so the proxy injects it for requests to `api.mammouth.ai` as `MAMMOUTH_API_KEY` — the key never lies in the
sandbox filesystem:

```powershell
# Kit-declared service (like sbx secret set anthropic)
sbx secret set mammouth
```

> **Important:** `MAMMOUTH_API_KEY` is set to the placeholder `proxy-managed` in the sandbox — just like
> with Claude Code. The agent kit sets it via `credentials[].apiKey.name` + `proxyManaged: true`; the
> proxy transparently replaces the placeholder on outbound requests to `api.mammouth.ai`. This is intended,
> not an error. `env | grep MAMMOUTH` shows `MAMMOUTH_API_KEY=proxy-managed` (never the real key).

**Verification:**

```powershell
# 1. Secret is registered
sbx secret ls

# 2. Test call from the sandbox (key is injected by the proxy)
sbx exec mammouth-sandbox bash -c 'curl -s https://api.mammouth.ai/v1/models -H "Authorization: Bearer $MAMMOUTH_API_KEY" | head'
```

### Mistral Authentication

**Auth** — the API key is expected as the env variable `MISTRAL_API_KEY`. `mistral` is a **built-in service**
of `sbx`: it maps the service name to `MISTRAL_API_KEY` + domain `api.mistral.ai`. The key comes from
https://console.mistral.ai/.

**Set secret** — register the key as a global secret; the proxy injects it for requests to
`api.mistral.ai`, the key never lies in the sandbox filesystem:

```powershell
# Built-in service (like sbx secret set anthropic)
sbx secret set mistral
```

> **Important:** `MISTRAL_API_KEY` is set to the placeholder `proxy-managed` in the sandbox. The kit
> declares `credentials[].service: mistral` (`apiKey.name: MISTRAL_API_KEY`, `inject` as
> `Authorization: Bearer`); the proxy transparently replaces the placeholder on outbound requests to
> `api.mistral.ai`. `env | grep MISTRAL` shows `MISTRAL_API_KEY=proxy-managed` (never the real key).

**Verification:**

```powershell
# 1. Secret is registered
sbx secret ls

# 2. Test call from the sandbox (key is injected by the proxy)
sbx exec mistral-vibe-sandbox bash -c 'curl -s https://api.mistral.ai/v1/models -H "Authorization: Bearer $MISTRAL_API_KEY" | head'
```

> **Credential binding (important):** The agent kit declares the service `mistral` (third-party v2 kit) — on
> first sandbox start the binding must be confirmed (interactively, or in advance in
> `~/.config/sbx/credentials.yaml` with `mistral: apiKey.domains: [api.mistral.ai]`). Without the binding, the
> real key is **not** injected (only the sentinel `MISTRAL_API_KEY=proxy-managed` is set); `sbx create` then warns
> with "no binding authorizes this service". The local test (`local-test-kits.py`) fails in that case.

#### Z.AI (GLM) — Default Model GLM-5.3-Flash

`mistral-vibe-agent/mistral-vibe-agent.dockerfile` pins the startup model with `ENV VIBE_ACTIVE_MODEL=glm-flash`
(the env layer overrides `active_model`); additionally `~/.vibe/config.toml` sets `active_model = "glm-flash"`.
**GLM-5.3 (flagship)** is also directly selectable via Z.AI (alias `glm-5.3`, same provider/key), as is
the **free GLM-4.7-Flash** (alias `glm-4.7-flash`).
None of them are available **via Mistral** — only directly at Z.AI → dedicated OpenAI-compatible provider
`zai` (`https://api.z.ai/api/paas/v4`, `ZAI_API_KEY`). Create key: https://z.ai/manage-apikey/apikey-list
(login at https://z.ai/model-api, top up credit if needed). The proxy injects the key as `Authorization: Bearer`
for `api.z.ai` — the key never lies in the sandbox filesystem:

```powershell
sbx secret set zai
```

> **Credential binding:** in advance confirm/store `zai: apiKey.domains: [api.z.ai]` in `~/.config/sbx/credentials.yaml`
> (or `%APPDATA%\sbx\credentials.yaml`).
>
> **Also applies to OpenCode v3, Claude v3, and Mammouth:** the same `zai` secret activates the `zai` provider
> (GLM-5.3-Flash/GLM-5.3/GLM-4.7-Flash) in the configs `opencode-v3-agent/files/home/.config/opencode/opencode.jsonc`
> and `mammouth-agent/files/home/.config/mammouth/opencode.jsonc` (`provider.zai`, `ZAI_API_KEY`) — models selectable there
> and seeded as favorites.

**Alternative (without Z.AI key):** Mistral hosts GLM 5.3 itself as `zai-glm-5-3` (alias `glm`, provider
`mistral`, same `MISTRAL_API_KEY`). Selectable in the TUI via `/model`. Other Mistral IDs:
`zai-glm-5-2`, `mistral-large-latest`, `codestral-latest` (https://docs.mistral.ai/models/zai-glm-5-2).

> **Important — Mistral plan vs. credit:** The Mistral **plan** controls rate limits and model access, **not**
> the credit. **Free mode** (default for new accounts, incl. $10/mo API credits) has very low limits
> (→ `429`) and blocks **third-party models** like GLM (→ `403 tier_not_allowed`). For higher limits and
> Mistral-hosted GLM, a **paid plan** (Pro/Team/Enterprise) is required.
> Limits: https://admin.mistral.ai/plateforme/limits · Plan: https://admin.mistral.ai/subscription

#### Context7 API Key (optional)

For a higher rate limit, a Context7 API key can be used (https://context7.com/dashboard).
The kit declares the service `context7` (`credentials[].apiKey` with `name: CONTEXT7_API_KEY`,
`proxyManaged: true`). Register the key as a secret so the proxy injects it for requests to
`context7.com` as `Authorization: Bearer` — the key never lies in the sandbox filesystem:

```powershell
# Kit-declared service (like sbx secret set mammouth)
sbx secret set context7
```

> **Important:** `CONTEXT7_API_KEY` is set to the placeholder `proxy-managed` in the sandbox.
> The ctx7 CLI reads the variable and sends `Authorization: Bearer proxy-managed`; the proxy
> transparently replaces the placeholder on outbound requests to `context7.com`. This is intended,
> not an error. `echo $CONTEXT7_API_KEY` shows `proxy-managed` (never the real key).

Verification (identical to the check in the automated test `local-test-kits.py` — without a live API call):

```powershell
# 1. Secret is registered
sbx secret ls

# 2. In the sandbox: placeholder visible (never the real key) — that is the verification
sbx exec opencode-sandbox bash -c 'echo $CONTEXT7_API_KEY'   # → proxy-managed
```

The automated test deliberately checks only the placeholder (`echo $CONTEXT7_API_KEY` → `proxy-managed`),
no real request to `context7.com` — so it also runs in CI with fake keys.
A manual live call (the key is then injected by the proxy) is optionally possible:

```powershell
sbx exec opencode-sandbox bash -c 'npx ctx7 docs /vercel/next.js "app router"'
```

#### OpenRouter API Key (optional)

OpenRouter provides access to many models (Anthropic, OpenAI, Google, DeepSeek, ...) via a
unified endpoint with failover — configured in OpenCode as an additional provider
(`opencode-v3-agent/files/home/.config/opencode/opencode.jsonc` → `provider.openrouter`, DeepSeek remains the default model).
Docs: https://openrouter.ai/docs/cookbook/coding-agents/opencode-integration

`openrouter` is stored as a **kit-declared credential** in the v3 descriptor
(`opencode-v3-agent/opencode-v3-agent.yaml` → `credential@1`, `proxyManaged: true`).
It is enough to register the key as a secret; the descriptor sets `OPENROUTER_API_KEY` to the
placeholder `proxy-managed` and the proxy injects the real key on requests to `openrouter.ai` —
the key never lies in the sandbox filesystem:

```powershell
sbx secret set openrouter
```

> **Important:** `OPENROUTER_API_KEY` is set to the placeholder `proxy-managed` in the sandbox.
> OpenCode reads the variable as `apiKey` for the OpenRouter provider; the proxy replaces the
> placeholder transparently on outbound requests to `openrouter.ai`. This is intended, not an error.
> `echo $OPENROUTER_API_KEY` shows `proxy-managed` (never the real key).

Verification (identical to the check in the automated test `local-test-kits.py` — without a live API call):

```powershell
# 1. Secret is registered
sbx secret ls

# 2. In the sandbox: placeholder visible (never the real key)
sbx exec opencode-sandbox bash -c 'echo $OPENROUTER_API_KEY'   # → proxy-managed
```

Model switch in OpenCode via `/models` (e.g. `openrouter/~anthropic/claude-sonnet-latest`).

#### Google AI Studio API Key (optional)

Google Gemini offers a generous free tier (Flash models) and an inexpensive Pro tier — configured in OpenCode as an
additional provider (`opencode-v3-agent/files/home/.config/opencode/opencode.jsonc` → `provider.google`,
DeepSeek remains the default model). Docs: https://aistudio.google.com/apikey

`google` is stored as a **kit-declared credential** in the v3 descriptor
(`opencode-v3-agent/opencode-v3-agent.yaml` → `credential@1`, `proxyManaged: true`) (like `openrouter`).
It is enough to register the key as a secret; the descriptor sets the placeholder `proxy-managed` under
`GOOGLE_GENERATIVE_AI_API_KEY` (the env name that OpenCode's Google provider reads by default) and the
proxy injects the real key on requests to
`generativelanguage.googleapis.com` — the key never lies in the sandbox filesystem:

```powershell
# 1. Create Google AI Studio API key
#    https://aistudio.google.com/apikey

# 2. Built-in service (like sbx secret set anthropic / github)
sbx secret set google
```

> **Important:** The Google placeholder is stored in the sandbox under `GOOGLE_GENERATIVE_AI_API_KEY` as
> `proxy-managed`. OpenCode reads the variable as `apiKey` for the Google provider; the proxy replaces
> the placeholder transparently on outbound requests to `generativelanguage.googleapis.com`.
> This is intended, not an error. `echo $GOOGLE_GENERATIVE_AI_API_KEY` shows `proxy-managed`
> (never the real key).

Verification (identical to the check in the automated test `local-test-kits.py` — without a live API call):

```powershell
# 1. Secret is registered
sbx secret ls

# 2. In the sandbox: placeholder visible (never the real key)
sbx exec opencode-sandbox bash -c 'echo "${GOOGLE_GENERATIVE_AI_API_KEY:-<unset>}"'   # → proxy-managed
```

Model switch in OpenCode via `/models` (e.g. `google/gemini-3.5-flash`).

#### Stack Overflow API Key (optional)

Stack Overflow (`api.stackexchange.com`) is an **optional fallback source** for specific
error messages (exception stack traces, build failures, plugin conflicts) when Context7 returns no
results. Create the API key at **https://stackapps.com/applications** (register an application, then copy the `key`). The kit declares the service `stackoverflow` (`credentials[].apiKey` with
`name: STACKOVERFLOW_API_KEY`, `proxyManaged: true`) — like `context7`, a kit-declared
service. Register the key as a secret so the proxy injects it for requests to
`api.stackexchange.com` as `Authorization: Bearer` — the key never lies in the sandbox filesystem:

```powershell
# Kit-declared service (like sbx secret set context7)
sbx secret set stackoverflow
```

> **Important:** `STACKOVERFLOW_API_KEY` is set to the placeholder `proxy-managed` in the sandbox.
> The agent sends `Authorization: Bearer proxy-managed`; the proxy replaces the placeholder
> transparently on outbound requests to `api.stackexchange.com`. This is intended, not an error.
> `echo $STACKOVERFLOW_API_KEY` shows `proxy-managed` (never the real key).

The API docs are **offline in the kit**: `opencode-v3-agent/files/home/stackexchange-api.md` → `~/stackexchange-api.md`
(compact endpoint table, generic parameters, API version `api_revision`); detailed docs with all
parameters per method are in `~/stackexchange-api-detail.md` (read only when needed). This saves context —
the website https://api.stackexchange.com/docs is only fetched when things are unclear. The
API version (`api_revision`) can be verified via `GET /2.3/info?site=stackoverflow`.
The **update check** runs in the validate script (`local-test/local-test-kits.py --validate-only`,
IntelliJ config `local-test-kits-validate-only`): it compares the documented version in the
doc files with the official change log (`https://api.stackexchange.com/docs/change-log`) and
**fails** when a newer version exists (update doc files + `api_revision`).
All kits carry identical copies (`opencode-v3-agent/files/home/`, `mammouth-agent/files/home/`, ...),
because each agent has its own
`files/home/` mapping.

Usage rules (SO-1…SO-4):
- **Last source** in the query hierarchy (after Context7/other sources, only on empty results).
- The AI asks the user **explicitly for permission before every API call**.
- **Never** via `websearch`/`webfetch`, only as a direct API call against `api.stackexchange.com`.
- Calls without a registered secret or without consent are not executed (network policy blocks them).

#### SonarCloud API Token (optional)

SonarCloud (`https://sonarcloud.io`) provides the results of CI analysis (Quality Gate, Issues,
Measures, Coverage) via the web API. The kit declares the service `sonarcloud`
(`credentials[].apiKey` with `name: SONAR_TOKEN`, `proxyManaged: true`) — the domains
`sonarcloud.io`/`*.sonarcloud.io` are in the network allowlist. Create a token at
**https://sonarcloud.io/account/security** and register it as a secret:

```powershell
sbx secret set sonarcloud
```

> **Important:** `SONAR_TOKEN` is set to the placeholder `proxy-managed` in the sandbox.
> The agent sends `Authorization: Bearer proxy-managed`; the proxy replaces the placeholder
> transparently on outbound requests to `sonarcloud.io`. `echo $SONAR_TOKEN` never shows the real key.

Example (Quality Gate; `<key>` = SonarCloud project key):

```bash
curl -s -H "Authorization: Bearer $SONAR_TOKEN" \
  "https://sonarcloud.io/api/qualitygates/project_status?projectKey=<key>"
```

**No** `sonar-scanner` runs in the sandbox — only result queries; scans remain in CI.

#### Sonatype Central Portal User Token (optional)

The Central Portal API (`https://central.sonatype.com`, Publisher API) and the legacy Nexus
(`https://oss.sonatype.org`) are in the network allowlist. The kit declares the service
`sonatype` (`credentials[].apiKey` with `name: SONATYPE_TOKEN`, `proxyManaged: true`, injection
as `Authorization: Bearer` for both domains). The user token is generated at
**https://central.sonatype.com/account** and is a `username:password` pair — store the
**finished Base64 string** as the secret:

```powershell
$b64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes("username:password"))
sbx secret set sonatype -t $b64
```

> **Important:** `SONATYPE_TOKEN` is set to `proxy-managed` in the sandbox; the proxy injects
> the real bearer header on requests to `central.sonatype.com`/`oss.sonatype.org`. The
> credential binding (`~/.config/sbx/credentials.yaml` or `%APPDATA%\sbx\credentials.yaml`)
> must contain `sonatype.apiKey.domains: [central.sonatype.com, oss.sonatype.org]`. For
> public queries (search, Maven Central metadata, Mend badges), no token is required.
