# 8. Cross-cutting Concepts

## Permission policy (single source)

- Canonical policy: [permissions.yaml](../../tools/mcp-curator/permissions.yaml) — agent-neutral tool globs, `default: deny`, last matching rule wins.
- Generator: [tools/mcp-curator/gen-mcp-permissions.py](../../tools/mcp-curator/gen-mcp-permissions.py) `--generate` writes the six agent configs, [tools/mcp-curator/mcp-policy.json](../../tools/mcp-curator/mcp-policy.json) and the effective deny report [docs/operations/mcp/permissions-report.md](../operations/mcp/permissions-report.md); `--check` (run by `--validate-only` and CI drift job) fails on drift.
- Tool inventory: [tools/mcp-curator/mcp-tools.json](../../tools/mcp-curator/mcp-tools.json) (gateway snapshot) feeds expansion and the deny report.
- No per-agent deviation and no run-config restriction; K8s/Docker/IDE write/exec tools are `ask` for prompting agents and `deny` for Vibe/Pi; `configuration_view` is denied.
- Runtime guardrails: OpenCode-family permission rules, OpenCode 2 native permission array, Claude allow/ask/deny, Vibe pre-tool hook, Pi extension guard.

## Credential injection (`proxy-managed`)

Kit-declared `credentials[]` in descriptors set placeholder env vars (`proxy-managed`) and `inject` rules (domain + scheme). The sandbox proxy substitutes the real secret for requests to those domains. Examples: API keys (`ANTHROPIC_API_KEY`, `DEEPSEEK_API_KEY`, `MISTRAL_API_KEY`, `MAMMOUTH_API_KEY`, `ZAI_API_KEY`, `OPENROUTER_API_KEY`, `GOOGLE_GENERATIVE_AI_API_KEY`, `GEMINI_API_KEY`, `CONTEXT7_API_KEY`, `STACKOVERFLOW_API_KEY`, `SONAR_TOKEN`, `SONATYPE_TOKEN`), GitHub Packages Maven (`GITHUB_MAVEN_TOKEN`, bearer injection), `gh`/Git via HTTPS. Details: [Authentication and Secrets](../operations/auth-secrets.md).

## Network policy (deny-by-default)

- Declared per descriptor (`network-policy@1` → `permissions.network.allow`); enforced by the sandbox proxy; non-allowlisted hosts return HTTP 403.
- Generated per-kit `files/home/**/network-policy.md` via [tools/gen-network-policy-md.py](../../tools/gen-network-policy-md.py) (`--check` enforced).
- Host ports (`localhost`, `127.0.0.1`, `host.docker.internal:64615`/`:64342`) are deliberately not allowlisted (Issue #163).

## MCP gateway and curation

- Host MCP servers exposed at `mcp-gateway.docker.internal/mcp`; every kit declares the gateway connection itself (OpenCode v3/OpenCode 2, Claude via `claude-config.py`, Mammouth, Vibe, Pi).
- In-sandbox curation proxy `127.0.0.1:7337`: default/lazy/never visibility, lazy groups enabled on demand, meta-tools, policy from `mcp-policy.json`. Trust boundary discussion: [mcp-gateway-security.md](../operations/mcp/mcp-gateway-security.md).

## Skills bundles

Two bundles installed into `~/.agents/skills/` by `install-tooling-user.sh`: Matt Pocock skills (pinned release tag, update-checked) and `dboeckli/ai-agent-skills`. `--skills=off` prevents host skill-store mounting. Kit rules take precedence on conflict. See [Skills](../operations/skills.md).

## Git identity

Descriptors declare `com.docker.sandbox/git-identity@1` (`optional: true`): sbx copies host `user.name`/`user.email` as global git defaults; repo-local config wins. Repo hooks (`core.hooksPath`) enforce branch names and reject AI-attribution trailers.

## Context staging and agent configuration

`agent-context@1` stages each kit's `context.md` under `/usr/share/sandbox/kit/<kit>/context.md`; the always-loaded agent profile points there. Agent configs (permission whitelist, MCP wiring, model defaults) live in `files/home/**` and are loaded at agent start (no hot reload).

## Maven and proxy integration

Lifecycle startup imports the proxy CA into JDK `cacerts`, writes `~/.m2/settings.xml` with a `<proxies>` block and the `github` server (missing settings are configured for GitHub Packages Maven), and detects an optional read-only host Maven cache mount as a `file://` repository profile. Application builds must route through the proxy for credential injection to apply.

Curator profiles, policy flow and the trust-boundary diagram: [Architecture overview](README.md#overview) (diagram in the [README](../../README.md#architecture-overview)).
