# Authentication and Secrets

> **`sbx secret` (v0.38+):** Das `-g`-Flag bei `sbx secret set` ist entfernt — Service-Secrets sind standardmäßig
> **global**, der Service ist ein Positionsargument (`sbx secret set github`). Mit `--sandbox <name>` scopen.
> Kit-deklarierte Services (context7/deepseek/openrouter/mammouth/mistral/zai/github-maven) funktionieren identisch. Third-Party-v2-Kits brauchen
> zusätzlich pro Service ein **Credential-Binding** (`%APPDATA%\sbx\credentials.yaml`; beim ersten Lauf interaktiv).

| Service | Secret | Befehl | Benötigt für |
|---------|--------|--------|--------------|
| GitHub | persönliches Token (`opencode-sandbox-kit-github-token`) | `sbx secret set github -t "<token>"` | `gh` CLI |
| GitHub Packages Maven | klassisches PAT, Scope `read:packages` | `sbx secret set github-maven -t "<pat>"` | Maven-Builds mit GitHub-Packages-Dependency |
| Anthropic | Anthropic API-Key | `sbx secret set anthropic` | Claude Code v3 |
| Mammouth | Mammouth API-Key | `sbx secret set mammouth` | Mammouth Code |
| Mistral | Mistral API-Key (Built-in-Service) | `sbx secret set mistral` | Mistral Vibe, OpenCode + Mammouth (Mistral-hosted GLM `zai-glm-5-3`) |
| Z.AI | Z.AI API-Key | `sbx secret set zai` | OpenCode, Mammouth, Mistral Vibe (GLM-5.3-Flash/GLM-5.3/GLM-4.7-Flash) |
| DeepSeek | DeepSeek API-Key | `sbx secret set deepseek` | OpenCode + Mammouth, Pi (Default-Modell `deepseek-flash`) |
| OpenRouter | OpenRouter API-Key | `sbx secret set openrouter` | OpenCode/Pi (optional) |
| Google | Google AI Studio API-Key | `sbx secret set google` | OpenCode (optional, `GOOGLE_GENERATIVE_AI_API_KEY`), Pi (optional, `GEMINI_API_KEY`) |
| Context7 | Context7 API-Key (optional) | `sbx secret set context7` | ctx7 (höheres Rate-Limit) |
| Stack Overflow | Stack Overflow API-Key (optional) | `sbx secret set stackoverflow` | Fallback-Quelle bei Fehlermeldungen |
| SonarCloud | SonarCloud API-Token (optional) | `sbx secret set sonarcloud` | Web-API für CI-Ergebnis-Abfragen (Quality Gate/Issues/Measures) |
| Sonatype Central | Central Portal User Token, Base64 `username:password` (optional) | `sbx secret set sonatype` | Central-Portal-API (Deployment-Status) / Legacy `oss.sonatype.org` |

Für den e2e-Test in GitHub Actions werden benötigt: `DOCKER_USERNAME` (Repo-Variable) +
`DOCKER_PAT` (Secret) für den **`sbx login`** (Docker-Account-Session — sbx verlangt sie zum
Erzeugen von Sandboxes). Für die Images wird eine **Repo-Variable `IMAGE_PREFIX`** (voller
Registry-Prefix ohne Image-Namen) gelesen — Default `docker.io/domboeckli`

### API-Keys & Billing: Konsolen-URLs

| Service | API-Key ansehen/erstellen | Abrechnung / Billing |
|---------|---------------------------|----------------------|
| OpenCode Zen | https://opencode.ai/auth | https://opencode.ai/auth (Guthaben) |
| Google Gemini | https://aistudio.google.com/apikey | https://console.cloud.google.com/billing |
| Anthropic | https://console.anthropic.com/settings/keys | https://console.anthropic.com/settings/billing |
| OpenRouter | https://openrouter.ai/settings/keys | https://openrouter.ai/settings/credits |
| DeepSeek | https://platform.deepseek.com/api_keys | https://platform.deepseek.com/top_up |
| GitHub | https://github.com/settings/tokens | — |
| Context7 | https://context7.com/dashboard | https://context7.com/dashboard |
| Stack Overflow | https://stackapps.com/applications | — |

> **Hinweis:** OpenCode Zen und Direkt-Provider (Google, Anthropic, ...) sind **getrennte Abrechnung**.
> Die Kosten-Anzeige in OpenCode (`$ x.xx spent`) ist eine **lokale Schätzung** aus
> `Token-Verbrauch × Modellpreis` — keine echte Abbuchung. Abgerechnet wird beim jeweiligen Provider
> über dessen Key/Guthaben.

### GitHub Authentication

Für `gh` CLI in der Sandbox ein persönliches GitHub-Token (Name: `opencode-sandbox-kit-github-token`) mit den
Scopes `read:org`, `read:packages`, `read:project`, `read:user` erstellen und als Secret speichern:

```powershell
sbx secret set github -t "<github-token>"
```

Das Token wird via Proxy automatisch injiziert – `gh auth status` funktioniert ohne weitere Konfiguration.

> **Hinweis:** Für Private-Repo-Zugriff, Push oder PR/Issue-Erstellung wird zusätzlich das `repo`-Scope
> benötigt. Dies kann via `gh auth refresh -h github.com -s repo` nachgefordert werden.

### GitHub Packages Maven (`github-maven`)

Maven-Builds, die ein Artifact aus **GitHub Packages** (`maven.pkg.github.com`) auflösen, brauchen ein
**separates** klassisches PAT (nur Scope `read:packages`) — GitHub Packages akzeptiert kein OAuth-Token
(`gho_…`) und das `github`-Secret bleibt unverändert für `gh`/`git push`:

```powershell
# 1. Klassisches PAT mit Scope read:packages anlegen: https://github.com/settings/tokens
# 2. Secret registrieren
sbx secret set github-maven -t "<classic-pat-read-packages>"
```

Das Kit wirkt beim Sandbox-Start über Startup-Hooks:
- `~/.m2/settings.xml` mit `<proxies>`-Block (`gateway.docker.internal:3128`) und Server `github`
  (Passwort `${env.GITHUB_MAVEN_TOKEN}`) — Maven muss **durch den Sandbox-Proxy routen**, damit die Injection greift.
- Proxy-CA-Import in die JDK-`cacerts` (Java muss das TLS-Intercept des Proxys vertrauen).

Der Proxy injiziert den echten `ghp_…`-Token als `Authorization: Bearer <pat>` bei Requests an
`maven.pkg.github.com` (GitHub Packages akzeptiert den klassischen PAT als Bearer; `scheme: basic`-Injection wird
vom Proxy nicht unterstützt). Der Token liegt nie im Sandbox-Filesystem. Das `credentials.yaml`-Binding
für den Kit-Service `github-maven` wird beim ersten Lauf automatisch angelegt (in CI manuell vorab hinterlegen).

> **Verifikation:** Nur echte Maven-Builds (`./mvnw validate` etc.) sind repräsentativ — `mvn dependency:get`
> ignoriert settings-`<proxies>` und läuft an der Injection vorbei (401 dort ist ein Fehlalarm).


### Maven Host-Cache wiederverwenden (optional)

Um den lokal gefüllten Maven-Cache des Hosts zu nutzen (statt Neu-Download je Sandbox), den Host
`~/.m2/repository` **read-only** mitmounten (keine Credentials, nur Artefakte):

```powershell
sbx run ./opencode-v3-agent/ `
    --skills=off `
    --static-mcp idea,k8s,docker `
    . `
    "C:\development\maven-repo:ro"
```

Der settings.xml-Startup-Hook erkennt den Mount (`/c/Users/<user>/.m2/repository`, `/c/*/maven-repo` oder `/c/*/m2-repository`) und ergänzt ein aktives Profil mit
`<repository id="host-cache" url="file://…">` (snapshots disabled). Maven prüft dann: Sandbox-lokal → Host-Cache
(`file://`, kopiert lokal statt Netz) → echte Remotes (Central/GitHub Packages). Ohne Mount bleibt settings.xml
unverändert; neu geladene Artefakte landen nur im Sandbox-lokalen Repo (Host-Cache bleibt read-only).

### Anthropic Authentication

Für Claude Code in der Sandbox wird der Anthropic API-Key als Secret gespeichert und vom Proxy verwaltet – der Key liegt nie im Sandbox-Filesystem:

```powershell
sbx secret set anthropic
```

Es wird davon ausgegangen, dass `ANTHROPIC_API_KEY` nicht als Env-Variable gesetzt ist – der Key wird interaktiv eingegeben. Falls bereits ein OAuth-Token existiert, wird nachgefragt – mit `-f` überschreiben:

```powershell
sbx secret set anthropic -f
```

Verifikation:

```powershell
sbx secret ls   # sollte "anthropic (stored)" zeigen
```

In der Sandbox sollte `env | grep -i ANTHROPIC` leer sein, während API-Calls über den Proxy trotzdem funktionieren.

### Mammouth Authentication

**Auth** — API-Key wird als Env-Variable `MAMMOUTH_API_KEY` erwartet (Provider `mammouth-ai` mit Base-URL
`https://api.mammouth.ai/v1`). Der Key stammt aus https://mammouth.ai/app/account/settings/api.

**Secret setzen** — es gibt keinen eingebauten Provider wie bei `anthropic`/`github`. Das Agent-Kit deklariert
den Service `mammouth` (`credentials[].apiKey` mit `name: MAMMOUTH_API_KEY`). Den Key als Secret registrieren,
damit der Proxy ihn für Requests an `api.mammouth.ai` als `MAMMOUTH_API_KEY` injiziert — der Key liegt nie im
Sandbox-Filesystem:

```powershell
# Kit-deklarierter Service (wie sbx secret set anthropic)
sbx secret set mammouth
```

> **Wichtig:** `MAMMOUTH_API_KEY` ist in der Sandbox auf den Platzhalter `proxy-managed` gesetzt — genau wie
> bei Claude Code. Das Agent-Kit setzt sie via `credentials[].apiKey.name` + `proxyManaged: true`; der
> Proxy ersetzt den Platzhalter transparent bei Outbound-Requests an `api.mammouth.ai`. Das ist gewollt,
> kein Fehler. `env | grep MAMMOUTH` zeigt `MAMMOUTH_API_KEY=proxy-managed` (nie den echten Key).

**Verifikation:**

```powershell
# 1. Secret ist registriert
sbx secret ls

# 2. Test-Call aus der Sandbox (Key wird vom Proxy injiziert)
sbx exec mammouth-sandbox bash -c 'curl -s https://api.mammouth.ai/v1/models -H "Authorization: Bearer $MAMMOUTH_API_KEY" | head'
```

### Mistral Authentication

**Auth** — API-Key wird als Env-Variable `MISTRAL_API_KEY` erwartet. `mistral` ist ein **Built-in-Service**
von `sbx`: Er mappt den Service-Namen auf `MISTRAL_API_KEY` + Domain `api.mistral.ai`. Der Key stammt aus
https://console.mistral.ai/.

**Secret setzen** — den Key als globales Secret registrieren; der Proxy injiziert ihn für Requests an
`api.mistral.ai`, der Key liegt nie im Sandbox-Filesystem:

```powershell
# Built-in-Service (wie sbx secret set anthropic)
sbx secret set mistral
```

> **Wichtig:** `MISTRAL_API_KEY` ist in der Sandbox auf den Platzhalter `proxy-managed` gesetzt. Das Kit
> deklariert `credentials[].service: mistral` (`apiKey.name: MISTRAL_API_KEY`, `inject` als
> `Authorization: Bearer`); der Proxy ersetzt den Platzhalter transparent bei Outbound-Requests an
> `api.mistral.ai`. `env | grep MISTRAL` zeigt `MISTRAL_API_KEY=proxy-managed` (nie den echten Key).

**Verifikation:**

```powershell
# 1. Secret ist registriert
sbx secret ls

# 2. Test-Call aus der Sandbox (Key wird vom Proxy injiziert)
sbx exec mistral-vibe-sandbox bash -c 'curl -s https://api.mistral.ai/v1/models -H "Authorization: Bearer $MISTRAL_API_KEY" | head'
```

> **Credential-Binding (wichtig):** Das Agent-Kit deklariert den Service `mistral` (Third-Party-v2-Kit) — beim
> ersten Sandbox-Start muss das Binding bestätigt werden (interaktiv, oder vorab in
> `~/.config/sbx/credentials.yaml` mit `mistral: apiKey.domains: [api.mistral.ai]`). Ohne Binding wird der
> echte Key **nicht** injiziert (nur der Sentinel `MISTRAL_API_KEY=proxy-managed` gesetzt); `sbx create` warnt
> dann mit „no binding authorizes this service". Der lokale Test (`local-test-kits.py`) schlägt in dem Fall fehl.

#### Z.AI (GLM) — Default-Modell GLM-5.3-Flash

`mistral-vibe-agent/mistral-vibe-agent.dockerfile` pinnt das Start-Modell mit `ENV VIBE_ACTIVE_MODEL=glm-flash`
(Env-Layer überschreibt `active_model`), zusätzlich setzt `~/.vibe/config.toml` `active_model = "glm-flash"`.
**GLM-5.3 (Flagship)** ist ebenfalls direkt über Z.AI wählbar (Alias `glm-5.3`, gleicher Provider/Key), ebenso
das **kostenlose GLM-4.7-Flash** (Alias `glm-4.7-flash`).
Alle gibt es **nicht über Mistral**, sondern nur direkt bei Z.AI → eigener OpenAI-kompatibler Provider
`zai` (`https://api.z.ai/api/paas/v4`, `ZAI_API_KEY`). Key erstellen: https://z.ai/manage-apikey/apikey-list
(Login https://z.ai/model-api, ggf. Guthaben aufladen). Der Proxy injiziert den Key als `Authorization: Bearer`
für `api.z.ai` — der Key liegt nie im Sandbox-Filesystem:

```powershell
sbx secret set zai
```

> **Credential-Binding:** vorab `zai: apiKey.domains: [api.z.ai]` in `~/.config/sbx/credentials.yaml`
> (bzw. `%APPDATA%\sbx\credentials.yaml`) bestätigen/hinterlegen.
>
> **Gilt auch für OpenCode v3, Claude v3 und Mammouth:** dasselbe `zai`-Secret aktiviert den Provider `zai`
> (GLM-5.3-Flash/GLM-5.3/GLM-4.7-Flash) in den Configs `opencode-v3-agent/files/home/.config/opencode/opencode.jsonc`
> und `mammouth-agent/files/home/.config/mammouth/opencode.jsonc` (`provider.zai`, `ZAI_API_KEY`) — Modelle dort
> auswählbar und als Favoriten geseedet.

**Alternative (ohne Z.AI-Key):** Mistral hostet GLM 5.3 selbst als `zai-glm-5-3` (Alias `glm`, Provider
`mistral`, gleiche `MISTRAL_API_KEY`). In der TUI per `/model` wählbar. Weitere Mistral-IDs:
`zai-glm-5-2`, `mistral-large-latest`, `codestral-latest` (https://docs.mistral.ai/models/zai-glm-5-2).

> **Wichtig — Mistral-Plan vs. Guthaben:** Der Mistral-**Plan** steuert Rate-Limits und Modellzugriff, **nicht**
> das Guthaben. **Free mode** (Default neuer Accounts, inkl. $10/mo API-Credits) hat sehr niedrige Limits
> (→ `429`) und sperrt **Third-Party-Modelle** wie GLM (→ `403 tier_not_allowed`). Für höhere Limits und
> Mistral-hosted GLM ist ein **bezahlter Plan** (Pro/Team/Enterprise) nötig.
> Limits: https://admin.mistral.ai/plateforme/limits · Plan: https://admin.mistral.ai/subscription

#### Context7 API-Key (optional)

Für höheres Rate-Limit kann ein Context7 API-Key verwendet werden (https://context7.com/dashboard).
Das Kit deklariert den Service `context7` (`credentials[].apiKey` mit `name: CONTEXT7_API_KEY`,
`proxyManaged: true`). Den Key als Secret registrieren, damit der Proxy ihn für Requests an
`context7.com` als `Authorization: Bearer` injiziert — der Key liegt nie im Sandbox-Filesystem:

```powershell
# Kit-deklarierter Service (wie sbx secret set mammouth)
sbx secret set context7
```

> **Wichtig:** `CONTEXT7_API_KEY` ist in der Sandbox auf den Platzhalter `proxy-managed` gesetzt.
> Die ctx7-CLI liest die Variable und sendet `Authorization: Bearer proxy-managed`; der Proxy
> ersetzt den Platzhalter transparent bei Outbound-Requests an `context7.com`. Das ist gewollt,
> kein Fehler. `echo $CONTEXT7_API_KEY` zeigt `proxy-managed` (nie den echten Key).

Verifikation (identisch zur Prüfung im automatisierten Test `local-test-kits.py` — ohne Live-API-Call):

```powershell
# 1. Secret ist registriert
sbx secret ls

# 2. In der Sandbox: Platzhalter sichtbar (nie der echte Key) — das ist die Verifikation
sbx exec opencode-sandbox bash -c 'echo $CONTEXT7_API_KEY'   # → proxy-managed
```

Der automatisierte Test prüft bewusst nur den Platzhalter (`echo $CONTEXT7_API_KEY` → `proxy-managed`),
keinen echten Request an `context7.com` — damit läuft er auch im CI mit Fake-Keys.
Ein manueller Live-Call (Key wird dann vom Proxy injiziert) ist optional möglich:

```powershell
sbx exec opencode-sandbox bash -c 'npx ctx7 docs /vercel/next.js "app router"'
```

#### OpenRouter API-Key (optional)

OpenRouter bietet Zugriff auf viele Modelle (Anthropic, OpenAI, Google, DeepSeek, ...) über einen
einheitlichen Endpoint mit Failover — in OpenCode als zusätzlicher Provider konfiguriert
(`opencode-v3-agent/files/home/.config/opencode/opencode.jsonc` → `provider.openrouter`, DeepSeek bleibt Default-Modell).
Doku: https://openrouter.ai/docs/cookbook/coding-agents/opencode-integration

`openrouter` ist als **Kit-deklariertes Credential** im v3-Deskriptor
(`opencode-v3-agent/opencode-v3-agent.yaml` → `credential@1`, `proxyManaged: true`) hinterlegt.
Es reicht, den Key als Secret zu registrieren; der Deskriptor setzt `OPENROUTER_API_KEY` auf den
Platzhalter `proxy-managed` und der Proxy injiziert den echten Key bei Requests an `openrouter.ai` —
der Key liegt nie im Sandbox-Filesystem:

```powershell
sbx secret set openrouter
```

> **Wichtig:** `OPENROUTER_API_KEY` ist in der Sandbox auf den Platzhalter `proxy-managed` gesetzt.
> OpenCode liest die Variable als `apiKey` für den OpenRouter-Provider; der Proxy ersetzt den
> Platzhalter transparent bei Outbound-Requests an `openrouter.ai`. Das ist gewollt, kein Fehler.
> `echo $OPENROUTER_API_KEY` zeigt `proxy-managed` (nie den echten Key).

Verifikation (identisch zur Prüfung im automatisierten Test `local-test-kits.py` — ohne Live-API-Call):

```powershell
# 1. Secret ist registriert
sbx secret ls

# 2. In der Sandbox: Platzhalter sichtbar (nie der echte Key)
sbx exec opencode-sandbox bash -c 'echo $OPENROUTER_API_KEY'   # → proxy-managed
```

Modellwechsel in OpenCode via `/models` (z. B. `openrouter/~anthropic/claude-sonnet-latest`).

#### Google AI Studio API-Key (optional)

Google Gemini bietet einen generösen Free-Tier (Flash-Modelle) und einen günstigen Pro-Tier — in OpenCode als
zusätzlicher Provider konfiguriert (`opencode-v3-agent/files/home/.config/opencode/opencode.jsonc` → `provider.google`,
DeepSeek bleibt Default-Modell). Doku: https://aistudio.google.com/apikey

`google` ist als **Kit-deklariertes Credential** im v3-Deskriptor
(`opencode-v3-agent/opencode-v3-agent.yaml` → `credential@1`, `proxyManaged: true`) hinterlegt (wie `openrouter`).
Es reicht, den Key als Secret zu registrieren; der Deskriptor setzt den Platzhalter `proxy-managed` unter
`GOOGLE_GENERATIVE_AI_API_KEY` (der Env-Name, den OpenCodes Google-Provider standardmäßig liest) und der
Proxy injiziert den echten Key bei Requests an
`generativelanguage.googleapis.com` — der Key liegt nie im Sandbox-Filesystem:

```powershell
# 1. Google AI Studio API-Key erstellen
#    https://aistudio.google.com/apikey

# 2. Built-in-Service (wie sbx secret set anthropic / github)
sbx secret set google
```

> **Wichtig:** Der Google-Platzhalter liegt in der Sandbox unter `GOOGLE_GENERATIVE_AI_API_KEY` auf
> `proxy-managed`. OpenCode liest die Variable als `apiKey` für den Google-Provider; der Proxy ersetzt
> den Platzhalter transparent bei Outbound-Requests an `generativelanguage.googleapis.com`.
> Das ist gewollt, kein Fehler. `echo $GOOGLE_GENERATIVE_AI_API_KEY` zeigt `proxy-managed`
> (nie den echten Key).

Verifikation (identisch zur Prüfung im automatisierten Test `local-test-kits.py` — ohne Live-API-Call):

```powershell
# 1. Secret ist registriert
sbx secret ls

# 2. In der Sandbox: Platzhalter sichtbar (nie der echte Key)
sbx exec opencode-sandbox bash -c 'echo "${GOOGLE_GENERATIVE_AI_API_KEY:-<unset>}"'   # → proxy-managed
```

Modellwechsel in OpenCode via `/models` (z. B. `google/gemini-3.5-flash`).

#### Stack Overflow API-Key (optional)

Stack Overflow (`api.stackexchange.com`) ist eine **optionale Fallback-Quelle** bei konkreten
Fehlermeldungen (Exception-Stacktraces, Build-Fehler, Plugin-Konflikte), wenn Context7 keine
Ergebnisse liefert. Den API-Key anlegen unter **https://stackapps.com/applications** (Application
registrieren, dann `key` kopieren). Das Kit deklariert den Service `stackoverflow` (`credentials[].apiKey` mit
`name: STACKOVERFLOW_API_KEY`, `proxyManaged: true`) — wie `context7` ein Kit-deklarierter
Service. Den Key als Secret registrieren, damit der Proxy ihn für Requests an
`api.stackexchange.com` als `Authorization: Bearer` injiziert — der Key liegt nie im Sandbox-Filesystem:

```powershell
# Kit-deklarierter Service (wie sbx secret set context7)
sbx secret set stackoverflow
```

> **Wichtig:** `STACKOVERFLOW_API_KEY` ist in der Sandbox auf den Platzhalter `proxy-managed` gesetzt.
> Der Agent sendet `Authorization: Bearer proxy-managed`; der Proxy ersetzt den Platzhalter
> transparent bei Outbound-Requests an `api.stackexchange.com`. Das ist gewollt, kein Fehler.
> `echo $STACKOVERFLOW_API_KEY` zeigt `proxy-managed` (nie den echten Key).

Die API-Doku liegt **offline im Kit**: `opencode-v3-agent/files/home/stackexchange-api.md` → `~/stackexchange-api.md`
(kompakte Endpoint-Tabelle, generische Parameter, API-Version `api_revision`); Detail-Doku mit allen
Parametern je Methode in `~/stackexchange-api-detail.md` (nur bei Bedarf lesen). Das spart Kontext —
die Website https://api.stackexchange.com/docs wird nur noch bei Unklarheiten abgerufen. Die
API-Version (`api_revision`) kann per `GET /2.3/info?site=stackoverflow` verifiziert werden.
Der **Update-Check** läuft im Validate-Script (`local-test/local-test-kits.py --validate-only`,
IntelliJ-Config `local-test-kits-validate-only`): er vergleicht die dokumentierte Version in den
Doku-Dateien mit dem offiziellen Change-Log (`https://api.stackexchange.com/docs/change-log`) und
**schlägt fehl**, wenn eine neuere Version existiert (Doku-Dateien + `api_revision` aktualisieren).
Alle Kits führen identische Kopien (`opencode-v3-agent/files/home/`, `mammouth-agent/files/home/`, ...),
weil jeder Agent sein eigenes
`files/home/`-Mapping hat.

Nutzungsregeln (SO-1…SO-4):
- **Letzte Quelle** in der Abfragehierarchie (nach Context7/anderen Quellen, nur bei leeren Ergebnissen).
- Die KI fragt den Benutzer **vor jedem API-Call explizit um Erlaubnis**.
- **Nie** über `websearch`/`webfetch`, nur als direkter API-Call gegen `api.stackexchange.com`.
- Calls ohne registriertes Secret oder ohne Zustimmung werden nicht ausgeführt (Netzwerk-Policy blockt).

#### SonarCloud API-Token (optional)

SonarCloud (`https://sonarcloud.io`) stellt die Ergebnisse der CI-Analyse (Quality Gate, Issues,
Measures, Coverage) über die Web-API bereit. Das Kit deklariert den Service `sonarcloud`
(`credentials[].apiKey` mit `name: SONAR_TOKEN`, `proxyManaged: true`) — die Domains
`sonarcloud.io`/`*.sonarcloud.io` sind in der Netzwerk-Allowlist. Token anlegen unter
**https://sonarcloud.io/account/security** und als Secret registrieren:

```powershell
sbx secret set sonarcloud
```

> **Wichtig:** `SONAR_TOKEN` ist in der Sandbox auf den Platzhalter `proxy-managed` gesetzt.
> Der Agent sendet `Authorization: Bearer proxy-managed`; der Proxy ersetzt den Platzhalter
> transparent bei Outbound-Requests an `sonarcloud.io`. `echo $SONAR_TOKEN` zeigt nie den echten Key.

Beispiel (Quality Gate; `<key>` = SonarCloud-Projekt-Key):

```bash
curl -s -H "Authorization: Bearer $SONAR_TOKEN" \
  "https://sonarcloud.io/api/qualitygates/project_status?projectKey=<key>"
```

Es läuft **kein** `sonar-scanner` in der Sandbox — nur Ergebnis-Abfrage; Scans bleiben in der CI.

#### Sonatype Central Portal User Token (optional)

Die Central Portal API (`https://central.sonatype.com`, Publisher-API) und das Legacy-Nexus
(`https://oss.sonatype.org`) sind in der Netzwerk-Allowlist. Das Kit deklariert den Service
`sonatype` (`credentials[].apiKey` mit `name: SONATYPE_TOKEN`, `proxyManaged: true`, Injection
als `Authorization: Bearer` für beide Domains). Der User Token wird unter
**https://central.sonatype.com/account** erzeugt und ist ein `username:password`-Paar — als Secret
den **fertigen Base64-String** hinterlegen:

```powershell
$b64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes("username:password"))
sbx secret set sonatype -t $b64
```

> **Wichtig:** `SONATYPE_TOKEN` ist in der Sandbox auf `proxy-managed` gesetzt; der Proxy injiziert
> den echten Bearer-Header bei Requests an `central.sonatype.com`/`oss.sonatype.org`. Das
> Credential-Binding (`~/.config/sbx/credentials.yaml` bzw. `%APPDATA%\sbx\credentials.yaml`)
> muss `sonatype.apiKey.domains: [central.sonatype.com, oss.sonatype.org]` enthalten. Für
> öffentliche Abfragen (Suche, Maven-Central-Metadaten, Mend-Badges) ist kein Token nötig.
