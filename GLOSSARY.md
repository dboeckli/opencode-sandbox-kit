# Glossary

Domain terms used across this repo. Engineering skills should use this vocabulary when writing issues, specs, proposals, and test names.

- **Kit / Agent-Kit** — a `kind: workload` kit directory at the repo root (`opencode-v3-agent/`, `opencode2-v3-agent/`, `claude-v3-agent/`, `mammouth-agent/`, `mistral-vibe-agent/`, `pi-agent/`) plus its descriptor, Dockerfile, config files and install scripts.
- **Descriptor** — the kit-spec-v3 YAML file (`<kit>/<kit>.yaml`) declaring the workload name, args, credentials, network policy, capabilities and lifecycle hooks.
- **Kit-Spec v3 / workload** — the sbx kit format used by all six kits (`schemaVersion: "3"`, `kind: workload`); validated via the kit builder (`sbx kit validate`) and e2e runs.
- **Agent-Context** — the staged `context.md` file for a kit, read at runtime via the `agent-context@1` pointer (for example `/usr/share/sandbox/kit/<kit>/context.md`).
- **Base-Image** — the Docker-managed custom-workload base `docker.io/sbx/shell-docker-image` (dated tag + digest pinned, Renovate-managed); Docker CLI, Compose, Buildx, Python and Go come from it.
- **Kit-Tooling** — the `install-tooling.sh` commands installing shared tools (Node, shfmt, uv, JDK, Maven, kubectl, Helm, Kafka) into a kit image; copies are kept identical across kits and drift-checked.
- **Sandbox Proxy** — the single outbound network path enforced by the sandbox via the descriptor's `network-policy@1` allowlist (deny-by-default).
- **sbx MCP Gateway** — the host-side gateway (`mcp-gateway.docker.internal/mcp`) that exposes host MCP servers (IntelliJ, Kubernetes, Docker, Browser) to the sandbox.
- **Curation Proxy** — the in-sandbox MCP proxy that advertises curated tool schemas, enables lazy groups on demand (`curator_enable_group` / `curator_disable_group`) and enforces `permissions.yaml`.
- **Permission Policy** — the canonical `permissions.yaml` (deny-by-default, last matching rule wins); `tools/mcp-curator/gen-mcp-permissions.py` generates the six agent configs and `docs/operations/mcp/permissions-report.md` from it.
- **Credential / `proxy-managed`** — a kit-declared secret service whose real value is injected by the sandbox proxy; the sandbox only sees the sentinel `proxy-managed`.
- **Image-Versionierung** — the release scheme for agent images: `<IMAGE_PREFIX>/sbx-<name>:<tag>` with `<basever>-<slug>.<ts>` for local/feature builds, `:local` as local tag, and `<basever>`/`:latest` published from `master`.
- **Host-Cache** — the optional read-only host Maven repository mount, detected by the lifecycle startup and added as a `file://` repository in `~/.m2/settings.xml`.
- **Skills Bundle** — the globally installed skill sets under `~/.agents/skills/` (Matt Pocock "grill skills" pinned to a release tag + `dboeckli/ai-agent-skills`), installed by `install-tooling-user.sh`.
