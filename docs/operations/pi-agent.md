# Pi Coding Agent Kit (Kit Spec v3)

Pi (`@earendil-works/pi-coding-agent`) runs as a standalone **v3 sandbox workload** under
`pi-agent/`. The kit has the same tooling as the other kits and wires the sbx MCP
Gateway directly via Pi's built-in MCP (`~/.pi/agent/mcp.json`) — no `pi-mcp-adapter` needed.

## Prerequisites

- `sbx` **≥ v0.45** — v3 format.
- Docker Desktop with `docker login` (publish) or local Docker daemon (build).
- Host MCP registered: `sbx mcp add idea --url http://localhost:64615/stream --skip-ssrf-check`
  (optionally `k8s`, `docker`, `browser`); create sandbox with `--static-mcp idea,k8s,docker,browser`.
- Secrets: `sbx secret set deepseek` (default model), optionally `zai`, `mistral`, `openrouter`,

## Layout

```
pi-agent/
├── pi-agent.yaml          # v3 descriptor (kind: workload, args.version, capabilities)
├── pi-agent.dockerfile    # Image: Kit-Tooling + Pi, ENTRYPOINT [pi]
├── context.md             # Sandbox detail context (agent-context@1, contentFile; pointer in profile)
└── files/home/
    ├── .local/bin/        # install-*.sh (copies), pi-startup-*.sh, mcp-check.sh
    ├── .config/git/hooks/ # commit-msg (remove AI attribution)
    ├── .pi/agent/         # AGENTS.md (always-loaded hard rules), settings.json, mcp.json, extensions/mcp-guard.ts, lib/mcp-guard-policy.ts
    ├── sbx-cli.md
```

v3 specifics compared to the v2 kits:

- No `sandbox:` block: image, entrypoint, and ENV are in the Dockerfile.
- No `setup.install`: tooling is baked during the image build; runtime initialization
  (proxy CA, Maven settings) runs via `com.docker.sandbox/lifecycle@1` `startup`.
- No `files/home` auto-mount: all files are placed into the image via `COPY`.
- Publish via `docker buildx build ./pi-agent -f ./pi-agent/pi-agent.yaml` (not `sbx kit push`,
  that is v1/v2).
- No composition with v1/v2 kits; `--template`/`--kit-arg imageTag` are gone.

## Startup Checks

Pi has **no** session hook that injects a check report into the system prompt. The checks are
therefore stored as scripts in the kit and are run **manually**:

```bash
bash ~/.config/sandbox-kit/run-checks.sh   # Tooling report (ctx7, gh, java/maven, docker, kubectl, helm, kafka, bruno, mcp-inspector, skills, sonar, pi)
bash ~/.config/sandbox-kit/check-infra.sh  # MCP/gateway reachability (mcp-check.sh)
```

Details: `~/.config/sandbox-kit/startup-checks.md` (analogous to Mistral Vibe, without auto hook).

## Tooling Parity

The image uses the same scripts and versions as the other kits:

- Node, shfmt, Liberica JDK, Maven, uv incl. `uvx` (`install-tooling.sh uv`, issue #284), Docker CLI
  (base image), Compose (base image), kubectl, Helm, Kafka — versions see `*_VER` in
  `install-tooling.sh` / Dockerfile `ARG` (SSOT)
- apt: `jq`, `python3`, `python3-pip`, `python3-yaml`, `libatomic1`
- `fd` + `ripgrep` (Pi otherwise fetches them on first start into `~/.pi/agent/bin`)
- Node (via `install-tooling.sh node`; the shell-docker-image base ships an older Node version)
- npm: `ctx7`, `skills`, `prettier`, `renovate`, `@usebruno/cli`, `@modelcontextprotocol/inspector`,
  `@earendil-works/pi-coding-agent`
- Agent user: git `commit-msg` hook, Matt-Pocock + dboeckli skills (`~/.agents/skills`, Pi recognizes
  them natively), Repsy docs clone (`~/docs/repsy-docs`)
- Fail-closed verify in the build (all tools + `pi --version` == pin)

The script copies are checked for drift by `python local-test/local-test-kits.py --validate-only`
(`INSTALL_SCRIPT_PAIRS`).

## Agent Configuration

`~/.pi/agent/settings.json`:

```json
{
  "defaultProvider": "deepseek",
  "defaultModel": "deepseek-flash",
  "defaultThinkingLevel": "medium"
}
```

`~/.pi/agent/mcp.json` (built-in MCP):

```json
{
  "mcpServers": {
    "mcp-gateway": {
      "url": "http://mcp-gateway.docker.internal/mcp",
      "headers": { "Authorization": "Bearer proxy-managed" }
    }
  }
}
```

`~/.pi/agent/extensions/mcp-guard.ts` blocks in the `tool_call` hook all `mcp__mcp_gateway__*` tools except
the read-only allowlist (same generated allow set as the other kits); canonical `ask` tools — including
`mcp__mcp_gateway__execute_run_configuration` — are denied on Pi (no prompt).

## Credentials

All provider keys go through the `proxyManaged` sentinel (`proxy-managed`); the sbx proxy replaces
it on requests to the respective API domain. Pi reads the env names:

| Provider | Env | Secret |
|---|---|---|
| DeepSeek (default) | `DEEPSEEK_API_KEY` | `sbx secret set deepseek` |
| Z.AI (GLM) | `ZAI_API_KEY` | `sbx secret set zai` |
| Mistral | `MISTRAL_API_KEY` | `sbx secret set mistral` |
| OpenRouter | `OPENROUTER_API_KEY` | `sbx secret set openrouter` |
| Google Gemini | `GEMINI_API_KEY` | `sbx secret set google` |
| Context7 | `CONTEXT7_API_KEY` | `sbx secret set context7` |
| Stack Overflow | `STACKOVERFLOW_API_KEY` | `sbx secret set stackoverflow` |
| GitHub Packages Maven | `GITHUB_MAVEN_TOKEN` | `sbx secret set github-maven` |
| SonarCloud | `SONAR_TOKEN` | `sbx secret set sonarcloud` |
| Sonatype Central | `SONATYPE_TOKEN` | `sbx secret set sonatype` |

## Start

```powershell
# Locally from the directory (sbx builds the kit)
sbx run ./pi-agent/ `
    --skills=off `
    --static-mcp idea,k8s,docker `
    . `
    "C:\development\maven-repo:ro"

# Published image
sbx run docker.io/domboeckli/sbx-pi-agent:local `
    --skills=off `
    --static-mcp idea,k8s,docker
```

## Build & Publish

```powershell
# Build/load locally (tag <pi-version>-<slug>.<ts> + local)
python local-test\build-and-publish-pi-image.py
python local-test\build-and-publish-pi-image.py --build-only

# CI: .github/workflows/build-and-publish-pi-image.yml (multi-arch, workflow_dispatch)
```

Tags: master `<pi-version>` + `latest`; branch (manual `workflow_dispatch` with `push: true` only)
`<pi-version>-<slug>.<ts>` + `<slug>`; local (run config) semver + `local`. PRs do not build an image.

## Tests

```powershell
python local-test\local-test-kits.py --validate-only   # Kit + pins + drift
python local-test\local-test-kits.py pi                # Sandbox scenario
```

The validate run checks the Pi pin (descriptor == Dockerfile ARG), the shared
custom workload base, the MCP guard unit tests, and warns about a newer npm version. **v3 source kits** are validated by `--validate-only`
via the kit builder: `sbx kit validate ./pi-agent/` **without** `--offline` (builder sandbox
`sbx-kit-builder`, Docker/KVM required). With `--offline`, sbx reports `no kit builder configured`; in
this case the run falls back to the offline probe and warns (no FAIL). The
descriptor/Dockerfile validation in the publish workflow or e2e scenario (`sbx run ./pi-agent/`)
additionally remains in place.
The e2e scenario also checks config, credential wiring, and the MCP gateway (the guard is covered by the unit test).

## Troubleshooting

- **`sbx` < v0.45**: v3 workload is not supported — update sbx.
- **No `mcp-*` in Pi**: sandbox created without `--static-mcp` (gateway not registered);
  recreate the sandbox.
- **`/mcp` shows no tools**: register host server (`sbx mcp add idea …`) and
  set `--static-mcp idea,k8s,docker`.
- **Tool missing in the image**: check build log; the fail-closed verify aborts the build.
