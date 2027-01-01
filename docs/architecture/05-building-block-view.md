# 5. Building Block View

## Repository layout

| Building block | Location | Responsibility |
|----------------|----------|----------------|
| Workload kits | `opencode-v3-agent/`, `opencode2-v3-agent/`, `claude-v3-agent/`, `mammouth-agent/`, `mistral-vibe-agent/`, `pi-agent/` | Descriptor (`<kit>.yaml`), Dockerfile, `context.md`, `files/home/**` (config, entrypoints, scripts, offline docs) |
| Shared tooling installer | `*/files/home/.local/bin/install-tooling.sh` (+ `install-tooling-user.sh`) | Installs Node, shfmt, uv, JDK, Maven, kubectl, Helm, Kafka; identical copies across kits, drift-checked |
| Permission policy | [permissions.yaml](../../permissions.yaml), [tools/gen-mcp-permissions.py](../../tools/gen-mcp-permissions.py), [tools/mcp-tools.json](../../tools/mcp-tools.json) | Single source for agent permissions + curator catalog/policy; generates agent configs and report |
| Network policy generator | [tools/gen-network-policy-md.py](../../tools/gen-network-policy-md.py) | Generates `network-policy.md` per kit from descriptors |
| Local test automation | [local-test/local-test-kits.py](../../local-test/local-test-kits.py), `local-test/build-and-publish-*.py`, `local-test/regenerate-sbx-doc.py` | Validation, drift/pin checks, e2e scenarios, image builds, doc regeneration |
| CI | `.github/workflows/validate.yml`, `e2e.yml`, `build-and-publish-*-image.yml` | Validation/drift on PRs, e2e and image publishing |
| Documentation | `README.md`, `INSTALL.md`, `AGENTS.md`, `docs/architecture/`, `docs/operations/` (planned, Issue #349), `docs/mcp/`, `docs/adr/`, `GLOSSARY.md` | See chapter 3 and [README](../../README.md) |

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

Details: [README — Dual Agent Support](../../README.md#dual-agent-support), [pi-agent.md](../pi-agent.md), [docs/mcp/](../mcp/).
