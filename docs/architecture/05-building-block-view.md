# 5. Building Block View

## Repository layout

| Building block | Location | Responsibility |
|----------------|----------|----------------|
| Workload kits | `opencode-v3-agent/`, `opencode2-v3-agent/`, `claude-v3-agent/`, `mammouth-agent/`, `mistral-vibe-agent/`, `pi-agent/` | Descriptor (`<kit>.yaml`), Dockerfile, `context.md`, `files/home/**` (config, entrypoints, scripts, offline docs) |
| Shared tooling installer | `*/files/home/.local/bin/install-tooling.sh` (+ `install-tooling-user.sh`) | Installs Node, shfmt, uv, JDK, Maven, kubectl, Helm, Kafka; identical copies across kits, drift-checked |
| Permission policy | [permissions.yaml](../../permissions.yaml), [tools/gen-mcp-permissions.py](../../tools/gen-mcp-permissions.py), [tools/mcp-tools.json](../../tools/mcp-tools.json) | Single source for agent permissions + curator catalog/policy; generates agent configs and report |
| Network policy generator | [tools/gen-network-policy-md.py](../../tools/gen-network-policy-md.py) | Generates `network-policy.md` per kit from descriptors |
| Kit context generator | [tools/gen-kit-context.py](../../tools/gen-kit-context.py), `tools/context-src/` | Generates the six `context.md` files from shared fragments + kit deltas |
| Local test automation | [local-test/local-test-kits.py](../../local-test/local-test-kits.py), `local-test/build-and-publish-*.py`, `local-test/regenerate-sbx-doc.py` | Validation, drift/pin checks, e2e scenarios, image builds, doc regeneration |
| CI | `.github/workflows/validate.yml`, `e2e.yml`, `build-and-publish-*-image.yml` | Validation/drift on PRs, e2e and image publishing |
| Documentation | `README.md`, `INSTALL.md`, `AGENTS.md`, `docs/architecture/`, `docs/operations/`, `docs/operations/mcp/`, `docs/adr/`, `GLOSSARY.md` | See chapter 3 and [README](../../README.md) |

```mermaid
flowchart TB
    Kit["Kit dir (descriptor + Dockerfile + files/home)"]
    Desc["Descriptor: credentials, network-policy, agent-context, lifecycle"]
    Img["Image: shell-docker-image + tooling + agent CLI + config"]
    Cfg["Generated configs"]
    Kit --> Desc
    Kit --> Img
    Perm["permissions.yaml"] --> Cfg
    ToolJson["tools/mcp-tools.json"] --> Cfg
    Cfg --> Kit
```

## Kit matrix

| Kit | Image (`IMAGE_PREFIX/sbx-<name>`) | Agent config (in sandbox) | Context staged as | Entrypoint / startup specifics |
|-----|-----------------------------------|---------------------------|-------------------|--------------------------------|
| opencode-v3 | `sbx-opencode` | `~/.config/opencode/opencode.jsonc` + server/TUI plugins | `~/.config/opencode/AGENTS.md` | `opencode-entrypoint`, plugin startup checks, model favorites seeded |
| opencode2-v3 | `sbx-opencode2` | `~/.config/opencode/opencode.jsonc` (V2 schema) + `cli.json` | `~/.config/opencode/AGENTS.md` | `opencode2-entrypoint`, V2 plugin startup checks; no `node_modules` bootstrap |
| claude-v3 | `sbx-claude` | `~/.claude/settings.json`, `~/.claude.json`; hooks/statusLine in `/etc/claude-code/managed-settings.json` | `~/.claude/CLAUDE.md` | `claude-entrypoint` merges settings + gateway; SessionStart hook |
| mammouth | `sbx-mammouth` | `~/.config/mammouth/opencode.jsonc` + plugins | `~/.config/mammouth/AGENTS.md` | `mammouth-entrypoint` seeds model favorites then `exec mammouth` |
| mistral-vibe | `sbx-mistral-vibe` | `~/.vibe/config.toml`, `~/.vibe/hooks.toml` (read-only guard) | `~/.vibe/AGENTS.md` | `vibe --agent auto-approve`; default model GLM via Z.AI/Mistral |
| pi | `sbx-pi-agent` | `~/.pi/agent/settings.json`, `mcp.json`, `extensions/mcp-guard.ts` | `~/.pi/agent/AGENTS.md` | `pi`; no OpenCode in image |

Agent CLI pins are Dockerfile `ARG`s (single source of truth); shared tooling versions live in `install-tooling.sh` `*_VER`. MCP tool prefixes: `mcp-gateway_<tool>` (OpenCode family, Mammouth, Vibe), `mcp__mcp-gateway__<tool>` (Claude), `mcp__mcp_gateway__<tool>` (Pi).

Details: [Agent Kits](../operations/kits.md), [pi-agent.md](../operations/pi-agent.md), [Host MCP Servers](../operations/mcp/README.md).

## Detailed repository layout

- `permissions.yaml` — kanonische MCP-Permission-Policy (Single Source of Truth; agent-neutrale Tool-Globs, `default: deny`, last match wins)
- `tools/gen-mcp-permissions.py` — Generator: `--snapshot` (Gateway-Inventar), `--generate` (6 Agent-Configs + Deny-Report), `--check` (Drift, in `--validate-only`)
- `tools/mcp-tools.json` — Gateway-Tool-Inventar (Snapshot; Basis für Expandierung + Deny-Report)
- `docs/operations/mcp/permissions-report.md` — generierter Report: effektiv `deny` je MCP-Server (Drift-Anzeige für neue Tools)

- `opencode-v3-agent/opencode-v3-agent.yaml` — v3 workload descriptor (Issue #242; Entrypoint `opencode-entrypoint`, Credentials inkl. openrouter/google, lifecycle)
- `opencode-v3-agent/opencode-v3-agent.dockerfile` — OpenCode-v3-Image (`docker.io/sbx/shell-docker-image`-Basis + Kit-Tooling + Config/Plugins; OpenCode-CLI via npm `opencode-ai` auf 1.x gepinnt; Favoriten-Seeding im Entrypoint)
- `opencode-v3-agent/files/home/.config/opencode/` — OpenCode config (Permission-Whitelist für IntelliJ-MCP-Tools via sbx MCP Gateway `mcp-gateway_*`; Provider `deepseek`/`openrouter`/`google`/`zai` (GLM, `ZAI_API_KEY`)/`mistral` (Mistral-hosted GLM `zai-glm-5-3`, `MISTRAL_API_KEY`); keine direkte `mcp.idea`-Konfiguration, siehe Abschnitt "IntelliJ MCP: Permission-Whitelist (kanonisch: `permissions.yaml`)"); `package.json` + `package-lock.json` pinnen die Plugin-Dependencies exakt (`@opencode-ai/plugin` = `OPENCODE_VERSION`, Renovate) und werden im Image per `npm ci` vorinstalliert (kein Cold-Bootstrap beim Start, Issue #290)
- `opencode2-v3-agent/opencode2-v3-agent.yaml` — OpenCode-2-v3-Descriptor (Issue #266; Entrypoint `opencode2-entrypoint`, Credentials inkl. openrouter/google, lifecycle)
- `opencode2-v3-agent/opencode2-v3-agent.dockerfile` — OpenCode-2-Image (`@opencode/cli` 2.x gepinnt, npm-Postinstall hardlinkt das Plattform-Binary; unbenutzte glibc/musl/AVX2-Varianten werden nach dem Verify gepruned; Favoriten-Seeding im Entrypoint)
- `opencode2-v3-agent/files/home/.config/opencode/` — V2-Config (native `providers`/`permissions`/`mcp.servers` mit `codemode: false`, `cli.json` für TUI-Parts; Server-Plugin `startup-checks`, TUI-Part `tui-plugins/startup-checks-tui`; bewusst **kein** `package.json`/`node_modules` — OpenCode 2 bündelt die Plugin-Dependencies im CLI-Binary, kein Cold-Bootstrap, Issue #306, abgesichert durch Validate- und e2e-Checks)
- `claude-v3-agent/claude-v3-agent.yaml` — Claude-Code-v3-Workload-Descriptor (`kind: workload`, Issue #242; Credentials anthropic/github/context7, `agent-context` → `~/.claude/CLAUDE.md`, lifecycle CA/Maven)
- `claude-v3-agent/claude-v3-agent.dockerfile` — Claude-v3-Image (shell-docker-image-Basis + Kit-Tooling + `.claude`/`.claude.json` + managed-settings; Claude-CLI via npm `@anthropic-ai/claude-code` gepinnt; Entrypoint `claude-entrypoint`)
- `claude-v3-agent/files/home/.claude/` — Settings/Permission-Whitelist/Doku (Permission-Whitelist `mcp__mcp-gateway__*`; keine `mcpServers.idea`-Konfiguration, siehe Abschnitt "IntelliJ MCP: Permission-Whitelist (kanonisch: `permissions.yaml`)")
- `claude-v3-agent/files/home/.local/bin/claude-config.py` + `claude-entrypoint.sh` — merged MCP-Gateway + Kit-Settings vor dem CLI-Start
- `mammouth-agent/mammouth-agent.yaml` — v3 workload descriptor (`kind: workload`, `args.version`/`buildArg: MAMMOUTH_VERSION`, credentials, network-policy, agent-context, lifecycle)
- `mammouth-agent/mammouth-agent.dockerfile` — Mammouth image (shell-docker-image base + Kit-Tooling + Mammouth-CLI, `ENTRYPOINT [mammouth-entrypoint]`; Favoriten-Seeding im Entrypoint + Build; `npm ci` installiert `~/.config/mammouth/node_modules` fail-closed aus dem Lockfile, Issue #306)
- `mammouth-agent/files/home/.local/bin/mammouth-entrypoint.sh` — Entrypoint-Wrapper: seedet die Favoriten VOR dem TUI-Start, dann `exec mammouth` (der `setup.startup`-Hook läuft erst danach und verlöre das Race)
- `mammouth-agent/files/home/.local/bin/seed-mammouth-model-favorites.py` — idempotenter Seeder (Favoriten-Liste, Order bleibt, fehlende Modelle werden angehängt); wird im Entrypoint, im `setup.startup`-Hook und beim Image-Build ausgeführt
- `mammouth-agent/files/home/.config/mammouth/` — Mammouth config for the agent kit (Provider `deepseek`, `zai`, `mistral`; `package.json` + `package-lock.json` pinnen die Plugin-Dependencies exakt — `@opencode-ai/plugin` = Upstream-OpenCode-Basis der Mammouth-CLI `1.18.31` zu `1.18.31.2`, `@opentui/*` `0.4.5` kompatibel zur CLI, `solid-js` `1.9.12` — und werden im Image per `npm ci` vorinstalliert, kein Cold-Bootstrap, Issue #306)
- `mistral-vibe-agent/mistral-vibe-agent.yaml` — v3 workload descriptor (kind: workload, name `mistral-vibe`, args/VIBE_VERSION, credentials, network-policy, agent-context, lifecycle)
- `mistral-vibe-agent/mistral-vibe-agent.dockerfile` — Vibe-Image (shell-docker-image + Kit-Tooling + `uv tool install mistral-vibe==<pin>`, `ENTRYPOINT [vibe, --agent, auto-approve]`)
- `pi-agent/pi-agent.yaml` — v3 workload descriptor (Kit-Spec v3, `kind: workload`, `args.version`/`buildArg: PI_VERSION`, `provides`, `capabilities`: network-policy, credential, agent-context, lifecycle)
- `pi-agent/pi-agent.dockerfile` — Pi image (shell-docker-image base + Kit-Tooling + `@earendil-works/pi-coding-agent`, `ENTRYPOINT [pi]`; kein OpenCode im Image)
- `pi-agent/files/home/.pi/agent/` — `settings.json` (deepseek/deepseek-flash), `mcp.json` (MCP-Gateway), `extensions/mcp-guard.ts` + `lib/mcp-guard-policy.ts` (Read-only-Guard, generierte Allow-Liste)
- `pi-agent/files/home/.local/bin/pi-startup-{ca,maven}.sh` — Lifecycle-Startup (Proxy-CA in JDK-cacerts, `~/.m2/settings.xml` inkl. Host-Cache)
- Immer geladene Agent-Profile mit den **Harten Regeln** (Diff-Review, Feature-Branch, kein Auto-Commit; Issue #276): `opencode-v3-agent/files/home/.config/opencode/AGENTS.md`, `opencode2-v3-agent/files/home/.config/opencode/AGENTS.md`, `claude-v3-agent/files/home/.claude/CLAUDE.md`, `mammouth-agent/files/home/.config/mammouth/AGENTS.md`, `mistral-vibe-agent/files/home/.vibe/AGENTS.md`, `pi-agent/files/home/.pi/agent/AGENTS.md` — die Details bleiben im gestagten `context.md` (`agent-context@1`-Pointer, `/usr/share/sandbox/kit/<kit>/context.md`)
- `pi-agent/context.md` — Sandbox-Detailkontext (via `agent-context@1` als Pointer im immer geladenen `~/.pi/agent/AGENTS.md`)
- `mistral-vibe-agent/mistral-vibe-agent.dockerfile` — pinned Vibe image (shell-docker-image + Kit-Tooling + `uv tool install mistral-vibe==<pin>`, `ENV VIBE_ACTIVE_MODEL=glm-flash`); Build/Publish via `.github/workflows/build-and-publish-mistral-vibe-image.yml`
- `mistral-vibe-agent/files/home/.vibe/config.toml` — MCP-Gateway-Verdrahtung (`[[mcp_servers]]` → `mcp-gateway.docker.internal/mcp`, `Bearer proxy-managed`) + Default-Modell GLM-5.3-Flash (Z.AI-Provider `zai`) + GLM-5.3 direkt via Z.AI (`glm-5.3`) + GLM-4.7-Flash gratis (`glm-4.7-flash`) + Mistral-hosted GLM (`glm` → `zai-glm-5-3`)
- `mistral-vibe-agent/files/home/.vibe/hooks.toml` + `files/home/.config/sandbox-kit/vibe-mcp-guard.py` — pre_tool-Read-only-Guard für die IntelliJ-MCP-Tools (auto-approve umgeht das Permission-System)
- `docs/operations/prerequisites.md` — kompakte Übersicht aller Voraussetzungen (Host + Sandbox + Secrets + Netzwerk)

