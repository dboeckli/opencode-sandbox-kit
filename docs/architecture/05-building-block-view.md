# 5. Building Block View

## Repository layout

| Building block | Location | Responsibility |
|----------------|----------|----------------|
| Workload kits | `opencode-v3-agent/`, `opencode2-v3-agent/`, `claude-v3-agent/`, `mammouth-agent/`, `mistral-vibe-agent/`, `pi-agent/` | Descriptor (`<kit>.yaml`), Dockerfile, `context.md`, `files/home/**` (config, entrypoints, scripts, offline docs) |
| Shared tooling installer | `*/files/home/.local/bin/install-tooling.sh` (+ `install-tooling-user.sh`) | Installs the shared kit tooling (canonical list: [tooling.md](../operations/tooling.md)); identical copies across kits, drift-checked |
| Permission policy | [permissions.yaml](../../tools/mcp-curator/permissions.yaml), [tools/mcp-curator/gen-mcp-permissions.py](../../tools/mcp-curator/gen-mcp-permissions.py), [tools/mcp-curator/mcp-tools.json](../../tools/mcp-curator/mcp-tools.json) | Single source for agent permissions + curator catalog/policy; generates agent configs and report |
| Network policy generator | [tools/gen-network-policy-md.py](../../tools/gen-network-policy-md.py) | Generates `network-policy.md` per kit from descriptors |
| Kit context generator | [tools/gen-kit-context.py](../../tools/gen-kit-context.py), `tools/context-src/` | Generates the six `context.md` files from shared fragments + kit deltas ([ADR-0001](../adr/0001-kit-context-from-shared-fragments.md)) |
| Local test automation | [local-test/local-test-kits.py](../../local-test/local-test-kits.py), `local-test/build-and-publish-*.py`, `local-test/regenerate-sbx-doc.py` | Validation, drift/pin checks, e2e scenarios, image builds, doc regeneration |
| CI | `.github/workflows/validate.yml`, `e2e.yml`, `build-and-publish-*-image.yml` | Validation/drift on PRs, e2e and image publishing |
| Documentation | `README.md`, `AGENTS.md`, `docs/architecture/`, `docs/operations/`, `docs/operations/mcp/`, `docs/adr/`, `GLOSSARY.md` | See chapter 3 and [README](../../README.md) |

```mermaid
flowchart TB
    Kit["Kit dir (descriptor + Dockerfile + files/home)"]
    Desc["Descriptor: credentials, network-policy, agent-context, lifecycle"]
    Img["Image: shell-docker-image + tooling + agent CLI + config"]
    Cfg["Generated configs"]
    Kit --> Desc
    Kit --> Img
    Perm["permissions.yaml"] --> Cfg
    ToolJson["tools/mcp-curator/mcp-tools.json"] --> Cfg
    Cfg --> Kit
```

## Kit matrix

| Kit | Image (`IMAGE_PREFIX/sbx-<name>`) | Agent config (in sandbox) | Always-loaded profile | Entrypoint / startup specifics |
|-----|-----------------------------------|---------------------------|-------------------|--------------------------------|
| opencode-v3 | `sbx-opencode` | `~/.config/opencode/opencode.jsonc` + server/TUI plugins | `~/.config/opencode/AGENTS.md` | `opencode-entrypoint`, plugin startup checks, model favorites seeded |
| opencode2-v3 | `sbx-opencode2` | `~/.config/opencode/opencode.jsonc` (V2 schema) + `cli.json` | `~/.config/opencode/AGENTS.md` | `opencode2-entrypoint`, V2 plugin startup checks; no `node_modules` bootstrap |
| claude-v3 | `sbx-claude` | `~/.claude/settings.json`, `~/.claude.json`; hooks/statusLine in `/etc/claude-code/managed-settings.json` | `~/.claude/CLAUDE.md` | `claude-entrypoint` merges settings + gateway; SessionStart hook |
| mammouth | `sbx-mammouth` | `~/.config/mammouth/opencode.jsonc` + plugins | `~/.config/mammouth/AGENTS.md` | `mammouth-entrypoint` seeds model favorites then `exec mammouth` |
| mistral-vibe | `sbx-mistral-vibe` | `~/.vibe/config.toml`, `~/.vibe/hooks.toml` (read-only guard) | `~/.vibe/AGENTS.md` | `vibe-entrypoint` starts curator then `vibe --agent auto-approve`; default model GLM via Z.AI/Mistral |
| pi | `sbx-pi-agent` | `~/.pi/agent/settings.json`, `mcp.json`, `extensions/mcp-guard.ts` | `~/.pi/agent/AGENTS.md` | `pi`; no OpenCode in image |

Agent CLI pins are Dockerfile `ARG`s (single source of truth); shared tooling versions live in `install-tooling.sh` `*_VER`. MCP tool prefixes: `mcp-gateway_<tool>` (OpenCode family, Mammouth, Vibe), `mcp__mcp-gateway__<tool>` (Claude), `mcp__mcp_gateway__<tool>` (Pi).

Details: [Agent Kits](../operations/kits.md), [pi-agent.md](../operations/pi-agent.md), [Host MCP Servers](../operations/mcp/README.md).

## Detailed repository layout

- `tools/mcp-curator/permissions.yaml` — canonical MCP permission policy (single source of truth; agent-neutral tool globs, `default: deny`, last match wins)
- `tools/mcp-curator/gen-mcp-permissions.py` — generator: `--snapshot` (gateway inventory), `--generate` (6 agent configs + deny report), `--check` (drift, in `--validate-only` and CI `--checks-only`)
- `tools/mcp-curator/mcp-tools.json` — gateway tool inventory (snapshot; basis for expansion + deny report)
- `docs/operations/mcp/permissions-report.md` — generated report: effective `deny` per MCP server (drift indicator for new tools)

- `opencode-v3-agent/opencode-v3-agent.yaml` — v3 workload descriptor (Issue #242; entrypoint `opencode-entrypoint`, credentials incl. openrouter/google, lifecycle)
- `opencode-v3-agent/opencode-v3-agent.dockerfile` — OpenCode v3 image (`docker.io/sbx/shell-docker-image` base + kit tooling + config/plugins; OpenCode CLI via npm `opencode-ai` pinned to 1.x; favorites seeding in the entrypoint)
- `opencode-v3-agent/files/home/.config/opencode/` — OpenCode config (permission whitelist for IntelliJ MCP tools via sbx MCP Gateway `mcp-gateway_*`; providers `deepseek`/`openrouter`/`google`/`zai` (GLM, `ZAI_API_KEY`)/`mistral` (Mistral-hosted GLM `zai-glm-5-3`, `MISTRAL_API_KEY`); no direct `mcp.idea` configuration, see [Permission whitelist](../operations/mcp/permissions.md)); `package.json` + `package-lock.json` pin plugin dependencies exactly (`@opencode-ai/plugin` = `OPENCODE_VERSION`, Renovate) and are preinstalled in the image via `npm ci` (no cold bootstrap at start, Issue #290)
- `opencode2-v3-agent/opencode2-v3-agent.yaml` — OpenCode 2 v3 descriptor (Issue #266; entrypoint `opencode2-entrypoint`, credentials incl. openrouter/google, lifecycle)
- `opencode2-v3-agent/opencode2-v3-agent.dockerfile` — OpenCode 2 image (`@opencode/cli` 2.x pinned, npm postinstall hardlinks the platform binary; unused glibc/musl/AVX2 variants are pruned after verify; favorites seeding in the entrypoint)
- `opencode2-v3-agent/files/home/.config/opencode/` — V2 config (native `providers`/`permissions`/`mcp.servers` with `codemode: false`, `cli.json` for TUI parts; server plugin `startup-checks`, TUI part `tui-plugins/startup-checks-tui`; deliberately **no** `package.json`/`node_modules` — OpenCode 2 bundles plugin dependencies in the CLI binary, no cold bootstrap, Issue #306, guarded by validate and e2e checks)
- `claude-v3-agent/claude-v3-agent.yaml` — Claude Code v3 workload descriptor (`kind: workload`, Issue #242; credentials incl. anthropic/mistral/zai/github/context7, `agent-context` → `~/.claude/CLAUDE.md`, lifecycle CA/Maven)
- `claude-v3-agent/claude-v3-agent.dockerfile` — Claude v3 image (shell-docker-image base + kit tooling + `.claude`/`.claude.json` + managed settings; Claude CLI via npm `@anthropic-ai/claude-code` pinned; entrypoint `claude-entrypoint`)
- `claude-v3-agent/files/home/.claude/` — settings/permission whitelist/docs (permission whitelist `mcp__mcp-gateway__*`; no `mcpServers.idea` configuration, see [Permission whitelist](../operations/mcp/permissions.md))
- `claude-v3-agent/files/home/.local/bin/claude-config.py` + `claude-entrypoint.sh` — merges MCP gateway + kit settings before CLI start
- `mammouth-agent/mammouth-agent.yaml` — v3 workload descriptor (`kind: workload`, `args.version`/`buildArg: MAMMOUTH_VERSION`, credentials, network-policy, agent-context, lifecycle)
- `mammouth-agent/mammouth-agent.dockerfile` — Mammouth image (shell-docker-image base + kit tooling + Mammouth CLI, `ENTRYPOINT [mammouth-entrypoint]`; favorites seeding in entrypoint + build; `npm ci` installs `~/.config/mammouth/node_modules` fail-closed from the lockfile, Issue #306)
- `mammouth-agent/files/home/.local/bin/mammouth-entrypoint.sh` — entrypoint wrapper: seeds favorites BEFORE the TUI starts, then `exec mammouth` (lifecycle `startup` runs after the entrypoint and would lose the race)
- `mammouth-agent/files/home/.local/bin/seed-mammouth-model-favorites.py` — idempotent seeder (favorites list, order preserved, missing models appended); runs in the entrypoint and during image build
- `mammouth-agent/files/home/.config/mammouth/` — Mammouth config for the agent kit (providers `deepseek`, `zai`, `mistral`; `package.json` + `package-lock.json` pin plugin dependencies exactly — `@opencode-ai/plugin` = upstream OpenCode base of Mammouth CLI `1.18.31` to `1.18.31.2`, `@opentui/*` `0.4.5` compatible with the CLI, `solid-js` `1.9.12` — and are preinstalled in the image via `npm ci`, no cold bootstrap, Issue #306)
- `mistral-vibe-agent/mistral-vibe-agent.yaml` — v3 workload descriptor (kind: workload, name `mistral-vibe`, args/VIBE_VERSION, credentials, network-policy, agent-context, lifecycle)
- `mistral-vibe-agent/mistral-vibe-agent.dockerfile` — pinned Vibe image (shell-docker-image + kit tooling + `uv tool install mistral-vibe==<pin>`, `ENV VIBE_ACTIVE_MODEL=glm-flash`, `ENTRYPOINT [vibe-entrypoint]` — wrapper starts the curator then runs `vibe --agent auto-approve`); build/publish via `.github/workflows/build-and-publish-mistral-vibe-image.yml`
- `pi-agent/pi-agent.yaml` — v3 workload descriptor (Kit-Spec v3, `kind: workload`, `args.version`/`buildArg: PI_VERSION`, `provides`, `capabilities`: network-policy, credential, agent-context, lifecycle)
- `pi-agent/pi-agent.dockerfile` — Pi image (shell-docker-image base + kit tooling + `@earendil-works/pi-coding-agent`, `ENTRYPOINT [pi]`; no OpenCode in the image)
- `pi-agent/files/home/.pi/agent/` — `settings.json` (deepseek/deepseek-flash), `mcp.json` (MCP gateway), `extensions/mcp-guard.ts` + `lib/mcp-guard-policy.ts` (read-only guard, generated allow-list)
- `pi-agent/files/home/.local/bin/pi-startup-{ca,maven}.sh` — lifecycle startup (proxy CA into JDK cacerts, `~/.m2/settings.xml` incl. host cache)
- Always-loaded agent profiles with the **hard rules** (diff review, feature branch, no auto-commit; Issue #276): `opencode-v3-agent/files/home/.config/opencode/AGENTS.md`, `opencode2-v3-agent/files/home/.config/opencode/AGENTS.md`, `claude-v3-agent/files/home/.claude/CLAUDE.md`, `mammouth-agent/files/home/.config/mammouth/AGENTS.md`, `mistral-vibe-agent/files/home/.vibe/AGENTS.md`, `pi-agent/files/home/.pi/agent/AGENTS.md` — details remain in the staged `context.md` (`agent-context@1` pointer, `/usr/share/sandbox/kit/<kit>/context.md`)
- `pi-agent/context.md` — sandbox detail context (via `agent-context@1` as pointer in the always-loaded `~/.pi/agent/AGENTS.md`)
- `mistral-vibe-agent/files/home/.vibe/config.toml` — MCP gateway wiring (`[[mcp_servers]]` → `mcp-gateway.docker.internal/mcp`, `Bearer proxy-managed`) + default model GLM-5.3-Flash (Z.AI provider `zai`) + GLM-5.3 directly via Z.AI (`glm-5.3`) + free GLM-4.7-Flash (`glm-4.7-flash`) + Mistral-hosted GLM (`glm` → `zai-glm-5-3`)
- `mistral-vibe-agent/files/home/.vibe/hooks.toml` + `files/home/.config/sandbox-kit/vibe-mcp-guard.py` — pre_tool read-only guard for IntelliJ MCP tools (auto-approve bypasses the permission system)
- `docs/operations/prerequisites.md` — compact overview of all prerequisites (host + sandbox + secrets + network)
