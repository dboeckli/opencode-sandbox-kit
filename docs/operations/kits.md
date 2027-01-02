# Agent Kits


Das Kit funktioniert mit **OpenCode v3, OpenCode 2, Claude Code v3, Mammouth Code, Mistral Vibe und Pi** (alles v3-Workloads) –
der Agent wird vom jeweiligen Kit-Image beim `sbx run` bestimmt:

| Agent | Template | Kit |
|-------|----------|-----|
| OpenCode v3 | `docker.io/domboeckli/sbx-opencode` (baut auf `docker.io/sbx/shell-docker-image` auf, OpenCode-CLI via npm gepinnt) | `opencode-v3-agent/` |
| OpenCode 2 | `docker.io/domboeckli/sbx-opencode2` (baut auf `docker.io/sbx/shell-docker-image` auf, `@opencode/cli` 2.x via npm gepinnt) | `opencode2-v3-agent/` |
| Claude Code v3 | `docker.io/domboeckli/sbx-claude` (baut auf `docker.io/sbx/shell-docker-image` auf, Claude-CLI via npm gepinnt) | `claude-v3-agent/` |
| Mammouth Code | `docker.io/domboeckli/sbx-mammouth` (baut auf `docker.io/sbx/shell-docker-image` auf, Mammouth-CLI gepinnt) | `mammouth-agent/` (v3-Workload, Pin im Descriptor/Dockerfile) |
| Mistral Vibe | `docker.io/domboeckli/sbx-mistral-vibe` (baut auf `docker.io/sbx/shell-docker-image` auf, Vibe via PyPI gepinnt) | `mistral-vibe-agent/` (v3-Workload, eigenes Image) |

Die mehrzeiligen Start-Commands stehen im [Quickstart](#quickstart) oben.

> **Host-MCP-Server via sbx MCP Gateway:** IntelliJ MCP einmalig `sbx mcp add idea --url http://localhost:64615/stream --skip-ssrf-check`
> (Host-Loopback, SSRF-Guard umgehen); Kubernetes, Host-Docker und Browser via `sbx mcp add k8s …`/`sbx mcp add docker …`/`sbx mcp add browser …`
> (`docs/operations/mcp/kubernetes-mcp-server.md`, `docs/operations/mcp/docker-mcp-server.md`, `docs/operations/mcp/browser-mcp-server.md`). Dann `--static-mcp idea,k8s,docker,browser` beim Erzeugen
> oder `sbx mcp load <name> --sandbox <sandbox-name>`.
> Die direkten IntelliJ-Host-Ports (`64615`/`64342`) sind bewusst **nicht** in der Sandbox-Allowlist — Zugriff nur
> über den Gateway (sonst wäre die `mcp-gateway_*`-Whitelist per `curl` umgehbar, Issue #163).
> Die Whitelist ist eine Agent-Guardrail, **keine** Netzgrenze: Der Gateway selbst ist aus der
> Sandbox per `curl` erreichbar (Restrisiko, Issue #229). Dasselbe gilt für die mitgelieferte MCP-Inspector-CLI
> (`mcp-inspector --cli`, Issue #231): sie spricht den Gateway direkt an und ist damit ebenfalls ein Weg an der
> Whitelist vorbei — Werkzeug, keine Grenze.
> Alle sechs erhalten dieselben Tools (JDK, Maven, Docker CLI, kubectl, Helm, Apache Kafka CLI, Bruno CLI, MCP-Inspector CLI, Skills, ctx7) und die
> Host-MCP-Server (IntelliJ/Kubernetes/Docker/Browser) über den Gateway
> (`mcp-gateway_<tool>` in OpenCode v3/OpenCode 2/Mammouth/Mistral Vibe, `mcp__mcp-gateway__<tool>` in Claude Code, `mcp__mcp_gateway__<tool>` in Pi). Die jeweilige
> Konfiguration wird automatisch gelesen:

- **OpenCode v3**: `~/.config/opencode/opencode.jsonc` + `~/.config/opencode/AGENTS.md` — Modell `deepseek/deepseek-flash` (DeepSeek V4.1 Flash); Zusatz-Provider `openrouter`, `google`, `zai` (GLM-5.3-Flash/GLM-5.3 sowie das **gratis** GLM-4.7-Flash via `ZAI_API_KEY`, `sbx secret set zai`) und `mistral` (Mistral-hosted GLM-5.3 `zai-glm-5-3` via `MISTRAL_API_KEY`, `sbx secret set mistral`). Der Model-Picker startet mit einer **Favorites**-Sektion der direkt angebundenen Modelle (DeepSeek V4.1 Flash/V4 Pro, GLM-5.3-Flash/GLM-5.3/GLM-4.7-Flash (gratis) via Z.AI, Mistral-hosted GLM-5.3), geseedet im Entrypoint/Build in `~/.local/state/opencode/model.json` (bestehende Favoriten/Reihenfolge bleiben erhalten, fehlende Seed-Modelle werden bei jedem Start ergänzt)
- **OpenCode 2**: `~/.config/opencode/opencode.jsonc` + `~/.config/opencode/AGENTS.md` — Modell `deepseek/deepseek-flash`
- **Claude Code v3**: `~/.claude/settings.json` + `~/.claude/CLAUDE.md` + `~/.claude.json` (MCP-Gateway)
- **Mammouth Code**: `~/.config/mammouth/opencode.jsonc` + `~/.config/mammouth/AGENTS.md`
- **Mistral Vibe**: `~/.vibe/config.toml` (MCP-Gateway) + `~/.vibe/hooks.toml` (Read-only-Guard) + `~/.vibe/AGENTS.md`
- **Pi**: `~/.pi/agent/settings.json` (Default-Modell) + `~/.pi/agent/mcp.json` (MCP-Gateway) + `~/.pi/agent/extensions/mcp-guard.ts` (Read-only-Guard) + `~/.pi/agent/AGENTS.md`

### Mammouth Code Agent-Kit

[Mammouth Code](https://info.mammouth.ai/docs/mammouth-code/) ist ein Open-Source-Fork von OpenCode.
Da `sbx` keinen eingebauten `mammouth`-Agenten kennt, liegt unter `mammouth-agent/` ein **eigenes
v3-Workload** (`kind: workload`, Name `mammouth`) – analog zum Pi-Kit:

- **Base-Image**: `docker.io/sbx/shell-docker-image` (Mammouth ist ein OpenCode-Fork;
  Docker-verwaltete Custom-Workload-Basis, kein Semver-Pin — Issue #254)
- **Entrypoint**: `mammouth-entrypoint` (seedet Favoriten, dann `exec mammouth`)
- **Auth**: `credential@1` für `api.mammouth.ai` (`name: MAMMOUTH_API_KEY`, `proxyManaged: true`,
  `inject` als `Authorization: Bearer`) — kit-spec v3
- **Tools**: installiert dieselben Tools wie die anderen Kits (JDK, Maven, Docker CLI, kubectl, Helm, Apache Kafka CLI, Bruno CLI, MCP-Inspector CLI, ctx7, Skills)
- **Config**: `~/.config/mammouth/opencode.jsonc` + `~/.config/mammouth/AGENTS.md`

Die Konfiguration liegt unter `~/.config/mammouth/` (XDG-app `mammouth`):

- **Modell**: `deepseek/deepseek-flash` (DeepSeek V4.1 Flash) als Default; Zusatz-Provider `zai` (GLM-5.3-Flash/GLM-5.3 sowie das **gratis** GLM-4.7-Flash via `ZAI_API_KEY`, `sbx secret set zai`) und `mistral` (Mistral-hosted GLM-5.3 `zai-glm-5-3` via `MISTRAL_API_KEY`, `sbx secret set mistral`). Der Model-Picker startet mit derselben **Favorites**-Sektion wie OpenCode (DeepSeek V4.1 Flash/V4 Pro, GLM-5.3-Flash/GLM-5.3/GLM-4.7-Flash (gratis) via Z.AI, Mistral-hosted GLM-5.3), geseedet in `~/.local/state/mammouth/model.json` (Mammouth ist ein OpenCode-Fork, gleiches Schema; bestehende Favoriten/Reihenfolge bleiben erhalten, fehlende Seed-Modelle werden bei jedem Start ergänzt). Der Seed läuft **im Entrypoint** (`mammouth-entrypoint` → `seed-mammouth-model-favorites.py`) und beim Image-Build — nicht über Lifecycle-`startup`, weil dieser erst **nach** dem TUI-Start läuft und Mammouth seinen In-Memory-Stand (ohne Favoriten) zurückschreibt. Änderungen an `model.json` bei laufendem TUI wirken erst nach einem Mammouth-Neustart.
- **IntelliJ/Kubernetes/Docker/Browser MCP**: über den sbx MCP Gateway (`mcp-gateway_<tool>`); da `sbx` Mammouth nicht als
  Agent-Integration kennt, ist der Gateway im Kit **explizit** verdrahtet (`mcp`-Block in `opencode.jsonc` →
  `http://mcp-gateway.docker.internal/mcp`, `Bearer proxy-managed`, Issue #139) — keine direkte `mcp.idea`-Config
- **Plugins**: Startup-Checks + Auto-Session (identisch zu OpenCode, da Fork)
- **PATH**: `mammouth`-Binary via Symlink `/usr/local/bin/mammouth` aufgelöst; `JAVA_HOME` via Dockerfile-`ENV` (v3)

**Installation** — das Image `docker.io/domboeckli/sbx-mammouth` backt Mammouth beim **Image-Build**, gepinnt auf
**v1.18.31.2** (`ARG MAMMOUTH_VERSION` im `mammouth-agent/mammouth-agent.dockerfile`, ausgeführt als User `agent`;
Pin via Renovate `mammouth-ai/code`; `local-test-kits.py --validate-only` warnt bei neuerem
GitHub-Release) und legt einen Symlink `/usr/local/bin/mammouth` an, damit der Entrypoint den
Agenten findet. Manuell nur nötig, wenn die Sandbox bereits läuft:

```bash
curl -fsSL https://code.mammouth.ai/install.sh | VERSION=1.18.31.2 bash
```

**Update/Uninstall:** `mammouth upgrade` bzw. `mammouth uninstall`.

> **Auth / Secret / Verifikation:** siehe [Authentication and Secrets](auth-secrets.md) — API-Key, `sbx secret set mammouth`, Platzhalter-Check.

### Mistral Vibe Agent-Kit

[Mistral Vibe](https://github.com/mistralai/mistral-vibe) ist Mistrals Open-Source-Coding-Agent (Python-CLI,
PyPI `mistral-vibe`). Da `sbx` keinen eingebauten `mistral-vibe`-Agenten kennt und Vibe kein vorgefertigtes
`docker/sandbox-templates`-Image ist, liegt unter `mistral-vibe-agent/` ein **eigenes Sandbox-Kit**
(v3-Workload, Name `mistral-vibe`) — nach dem [Docker-Guide](https://docs.docker.com/guides/mistral-vibe-sandbox/):

- **Base-Image**: eigenes, gepinntes Image `docker.io/domboeckli/sbx-mistral-vibe:<vibe-version>` — gebaut aus
  `docker.io/sbx/shell-docker-image` + `uv tool install mistral-vibe==<pin>` (siehe `mistral-vibe-agent/mistral-vibe-agent.dockerfile`).
  Publiziert **multi-arch (linux/amd64 + linux/arm64)** via
  `.github/workflows/build-and-publish-mistral-vibe-image.yml`: pro Architektur ein **nativer** Runner
  (`ubuntu-latest` / `ubuntu-24.04-arm`), Per-Arch-Image mit der Architektur im **Repo-Namen**
  (`docker.io/domboeckli/sbx-mistral-vibe-amd64` / `-arm64`), danach Manifest-Merge zum Multi-Arch-Index unter
  `docker.io/domboeckli/sbx-mistral-vibe` (`docker buildx imagetools create`; `uv tool install` läuft nicht unter QEMU-arm64).
- **Launch**: `sandbox.entrypoint: [vibe, "--agent", "auto-approve"]` in der spec (für `kind: sandbox` startet sbx ohne `entrypoint` die Default-Shell); das Dockerfile-`CMD` bleibt für `docker run`.
- **Auth**: Kit-deklarierter Service `mistral` → `MISTRAL_API_KEY` (Built-in-Service `mistral`, Sentinel
  `proxy-managed`, Proxy injiziert `Authorization: Bearer` für `api.mistral.ai`).
- **Start-Modell GLM-5.3-Flash (Z.AI)**: `spec.yaml` pinnt `VIBE_ACTIVE_MODEL=glm-flash` (Env-Layer gewinnt,
  ein persistierter `/model`-Wechsel leakt nicht in den nächsten Start); `~/.vibe/config.toml` setzt
  `active_model = "glm-flash"` und definiert
  Z.AI als OpenAI-kompatiblen Provider (`[[providers]]` `zai` → `https://api.z.ai/api/paas/v4`, `ZAI_API_KEY`;
  `[[models]]` `glm-flash` → `glm-5.3-flash`). **GLM-5.3 (Flagship) ist ebenfalls direkt über Z.AI wählbar**
  (Alias `glm-5.3` → `glm-5.3`, gleicher Provider/Key; ~10x Preis, stärker bei Agent-/Coding-Benchmarks), ebenso
  das **kostenlose GLM-4.7-Flash** (Alias `glm-4.7-flash`, leichtgewichtig, 200K Kontext).
  Alle gibt es **nur direkt bei Z.AI** (nicht über Mistral); Kit-Service `zai`
  (`sbx secret set zai`, Key: https://z.ai/manage-apikey/apikey-list).
- **Alternative ohne Z.AI-Key**: Mistral hostet GLM 5.3 selbst (`zai-glm-5-3`, Alias `glm`, Provider `mistral`,
  gleiche `MISTRAL_API_KEY`) — in der TUI per `/model` wählbar.
- **Config**: `~/.vibe/config.toml` (MCP-Gateway auf `http://mcp-gateway.docker.internal/mcp` + GLM-Provider/-Modelle),
  `~/.vibe/hooks.toml` + `~/.config/sandbox-kit/vibe-mcp-guard.py` (Read-only-Guard für die IntelliJ-MCP-Tools,
  da `auto-approve` das Permission-System umgeht) und `~/.vibe/AGENTS.md`.
- **Tools**: dieselben wie die anderen Kits (JDK, Maven, Docker CLI, kubectl, Helm, Apache Kafka CLI, Bruno CLI, MCP-Inspector CLI, ctx7, Skills).

> **Modell-Verfügbarkeit (wichtig):** **GLM-5.3-Flash** (`glm-5.3-flash`), **GLM-5.3** (`glm-5.3`) und
> **GLM-4.7-Flash** (`glm-4.7-flash`, gratis) sind direkt bei Z.AI verfügbar (`api.z.ai`, Provider `zai`, `ZAI_API_KEY`, `sbx secret set zai`) — **nicht über
> Mistral**. Über Mistral (la Plateforme) sind nur **`zai-glm-5-3`** und **`zai-glm-5-2`** verfügbar (Provider
> `mistral`, `MISTRAL_API_KEY`). Default ist GLM-5.3-Flash über den Z.AI-Provider; `glm` (Mistral-hosted
> `zai-glm-5-3`) ist die key-freie Alternative.

> **Image-Publish:** Das Image wird in CI gebaut (multi-arch amd64+arm64; native Runner + `imagetools create`). Der e2e-Workflow
> ruft den (auch manuell per `workflow_dispatch` startbaren) `build-and-publish-mistral-vibe-image.yml` als
> `publish-image`-Job **vor** der Szenario-Matrix auf. Über `e2e` wird nur bei **Push auf `master`/`main`** gepusht (`push: true`);
> auf Branches, `schedule`/Nightly und `workflow_dispatch` läuft der Build nur (`push: false`) — das `e2e`-Szenario baut
> dann das **lokale Kit-Verzeichnis**. Ein **manueller** `workflow_dispatch` von `build-and-publish-mistral-vibe-image`
> kann mit `push: true` (Default) auch Branch-Tags pushen. Das **frisch gebaute Branch-Image** prüft der Build-Job selbst:
> er lädt es (`load`) und vergleicht `vibe --version` im Image mit `ARG VIBE_VERSION`
> (`docker run --entrypoint vibe <img> --version`). Manuell: Workflow `Publish Mistral Vibe image` → *Run workflow*.
>
> **Tags:** `master`/`main` → `<pin>` (= `ARG VIBE_VERSION`) **und** `latest`. Branch-Tags (nur bei manuellem `workflow_dispatch`
> mit `push: true`) sind `<pin>-<branch-slug>.<YYYYMMDDHHMMSS>` + beweglicher Tag `<branch-slug>`; der `e2e`-Build auf
> Branches/PRs pusht nichts. Das `e2e`-Szenario nutzt auf `master`-Push den Release-Tag `<pin>` (Image-Ref
> `<IMAGE_PREFIX>/sbx-mistral-vibe:<pin>`), sonst (`schedule`, Branches, PRs) das lokale Kit-Verzeichnis. Der Pin steht in
> `mistral-vibe-agent/mistral-vibe-agent.yaml` (`args.version.default`) und im Dockerfile (`ARG VIBE_VERSION`).
>
> **Lokal (Windows-Host):** IntelliJ-Run-Config **`build-and-publish-mistral-vibe-image`** (baut + pusht) — Tag wie beim
> Feature-Branch-Build (`<pin>-<branch-slug>.<timestamp>`, semver) **plus** beweglicher Tag `local`.
>
> Build + push + lokal laden:
> ```powershell
> python local-test\build-and-publish-mistral-vibe-image.py
> ```
> Nur pushen:
> ```powershell
> python local-test\build-and-publish-mistral-vibe-image.py --no-load
> ```
> Nur bauen:
> ```powershell
> python local-test\build-and-publish-mistral-vibe-image.py --build-only
> ```
> Neben dem Push in die Registry wird das Image in den **lokalen Docker-Daemon** geladen (zweiter,
> gecachter Build).
> Voraussetzung: `docker` (Docker Desktop) mit `docker login` (Push nach Docker Hub). Der Vibe-Pin und
> `args.version.default` im Descriptor werden per Renovate (PyPI `mistral-vibe`) gemeinsam aktualisiert.

> **Auth / Secret / Verifikation:** siehe [Authentication and Secrets](auth-secrets.md#mistral-authentication) — `sbx secret set mistral`, Platzhalter-Check.


### Pi Coding Agent kit

See [pi-agent.md](pi-agent.md) for the Pi kit (layout, config, credentials, start, build & publish, troubleshooting).

### Claude Code Konfiguration

`~/.claude/settings.json` enthält:

- **Modell**: `claude-sonnet-4-6` als Default (`"model"`). Zusätzlich per Env-Variablen abgesichert
  (`ANTHROPIC_DEFAULT_SONNET_MODEL` + `ANTHROPIC_MODEL` via Kit-`environment.variables`), damit das Template
  die settings.json nicht mit einem Default-Modell (Opus 5) überschreiben kann.
- **IntelliJ MCP**: über den sbx MCP Gateway (`mcp__mcp-gateway__<tool>`), keine direkte `mcpServers.idea`-Config
- **StatusLine**: `bash ~/.claude/statusline.sh` – zeigt Modell, Kontext-Tokens, Kosten, geänderte Zeilen und Session-Dauer
- **SessionStart-Hook**: führt die Sandbox-Checks aus und übergibt den Report als System-Message
  (StatusLine + Hooks liegen in `managed-settings.json` unter `/etc/claude-code/` – höchste Precedence,
  Template-sicher, kein Settings-Race beim Start, siehe [session-start-hook-fix.md](session-start-hook-fix.md))
- **Permission-Whitelist (kanonisch: `permissions.yaml`)**: siehe Abschnitt "IntelliJ MCP Zugriff einschränken"

> **Hinweis:** Der Entrypoint `claude-entrypoint` merged die Kit-Felder aus `settings.kit.json` (und das
> MCP-Gateway in `~/.claude.json`) **vor** dem CLI-Start — u.a. `defaultMode: default` (damit `permissions.ask`
> für die K8s-Schreib-/Exec-Tools greift) und die Permission-Listen. Das Modell wird zusätzlich fest über die
> Env-Variablen erzwungen. Nach Änderungen am Kit das Image neu bauen (`build-and-publish-claude-v3-image`).

Die StatusLine (`~/.claude/statusline.sh`) wird beim Sandbox-Build aus
[dboeckli/ai-agent-skills](https://github.com/dboeckli/ai-agent-skills) installiert.
