# Agent Kits


The kit works with **OpenCode v3, OpenCode 2, Claude Code v3, Mammouth Code, Mistral Vibe, and Pi** (all v3 workloads) —
the agent is determined by the respective kit image on `sbx run`:

| Agent | Template | Kit |
|-------|----------|-----|
| OpenCode v3 | `docker.io/domboeckli/sbx-opencode` (builds on `docker.io/sbx/shell-docker-image`, OpenCode CLI pinned via npm) | `opencode-v3-agent/` |
| OpenCode 2 | `docker.io/domboeckli/sbx-opencode2` (builds on `docker.io/sbx/shell-docker-image`, `@opencode/cli` 2.x pinned via npm) | `opencode2-v3-agent/` |
| Claude Code v3 | `docker.io/domboeckli/sbx-claude` (builds on `docker.io/sbx/shell-docker-image`, Claude CLI pinned via npm) | `claude-v3-agent/` |
| Mammouth Code | `docker.io/domboeckli/sbx-mammouth` (builds on `docker.io/sbx/shell-docker-image`, Mammouth CLI pinned) | `mammouth-agent/` (v3 workload, pin in descriptor/Dockerfile) |
| Mistral Vibe | `docker.io/domboeckli/sbx-mistral-vibe` (builds on `docker.io/sbx/shell-docker-image`, Vibe pinned via PyPI) | `mistral-vibe-agent/` (v3 workload, own image) |
| Pi Coding Agent | `docker.io/domboeckli/sbx-pi-agent` (builds on `docker.io/sbx/shell-docker-image`, Pi CLI pinned via npm) | `pi-agent/` (v3 workload, own image) |

The multi-line start commands are in the [Quickstart](../../README.md#quickstart).

> **Host MCP servers via sbx MCP Gateway:** register IntelliJ MCP once with `sbx mcp add idea --url http://localhost:64615/stream --skip-ssrf-check`
> (host loopback, bypasses the SSRF guard); Kubernetes, host Docker, and Browser via `sbx mcp add k8s …`/`sbx mcp add docker …`/`sbx mcp add browser …`
> (`docs/operations/mcp/kubernetes-mcp-server.md`, `docs/operations/mcp/docker-mcp-server.md`, `docs/operations/mcp/browser-mcp-server.md`). Then `--static-mcp idea,k8s,docker,browser` when creating
> or `sbx mcp load <name> --sandbox <sandbox-name>`.
> The direct IntelliJ host ports (`64615`/`64342`) are deliberately **not** in the sandbox allowlist — access only
> via the gateway (otherwise the `mcp-gateway_*` whitelist would be bypassable via `curl`, issue #163).
> The whitelist is an agent guardrail, **not** a network boundary: the gateway itself is reachable from the
> sandbox via `curl` (residual risk, issue #229). The same applies to the bundled MCP Inspector CLI
> (`mcp-inspector --cli`, issue #231): it talks to the gateway directly and is therefore also a way around the
> whitelist — a tool, not a boundary.
> All six receive the same tools (JDK, Maven, Docker CLI, kubectl, Helm, Apache Kafka CLI, Bruno CLI, MCP Inspector CLI, skills, ctx7) and the
> host MCP servers (IntelliJ/Kubernetes/Docker/Browser) via the gateway
> (`mcp-gateway_<tool>` in OpenCode v3/OpenCode 2/Mammouth/Mistral Vibe, `mcp__mcp-gateway__<tool>` in Claude Code, `mcp__mcp_gateway__<tool>` in Pi). The respective
> configuration is read automatically:

- **OpenCode v3**: `~/.config/opencode/opencode.jsonc` + `~/.config/opencode/AGENTS.md` — model `deepseek/deepseek-flash` (DeepSeek V4.1 Flash); additional providers `openrouter`, `google`, `zai` (GLM-5.3-Flash/GLM-5.3 as well as the **free** GLM-4.7-Flash via `ZAI_API_KEY`, `sbx secret set zai`) and `mistral` (Mistral-hosted GLM-5.3 `zai-glm-5-3` via `MISTRAL_API_KEY`, `sbx secret set mistral`). The model picker starts with a **Favorites** section of directly connected models (DeepSeek V4.1 Flash/V4 Pro, GLM-5.3-Flash/GLM-5.3/GLM-4.7-Flash (free) via Z.AI, Mistral-hosted GLM-5.3), seeded in the entrypoint/build in `~/.local/state/opencode/model.json` (existing favorites/order are preserved, missing seed models are added on every start)
- **OpenCode 2**: `~/.config/opencode/opencode.jsonc` + `~/.config/opencode/AGENTS.md` — model `deepseek/deepseek-flash`
- **Claude Code v3**: `~/.claude/settings.json` + `~/.claude/CLAUDE.md` + `~/.claude.json` (MCP gateway)
- **Mammouth Code**: `~/.config/mammouth/opencode.jsonc` + `~/.config/mammouth/AGENTS.md`
- **Mistral Vibe**: `~/.vibe/config.toml` (MCP gateway) + `~/.vibe/hooks.toml` (read-only guard) + `~/.vibe/AGENTS.md`
- **Pi**: `~/.pi/agent/settings.json` (default model) + `~/.pi/agent/mcp.json` (MCP gateway) + `~/.pi/agent/extensions/mcp-guard.ts` (read-only guard) + `~/.pi/agent/AGENTS.md`

### Mammouth Code Agent Kit

[Mammouth Code](https://info.mammouth.ai/docs/mammouth-code/) is an open-source fork of OpenCode.
Since `sbx` has no built-in `mammouth` agent, `mammouth-agent/` contains its **own
v3 workload** (`kind: workload`, name `mammouth`) — analogous to the Pi kit:

- **Base image**: `docker.io/sbx/shell-docker-image` (Mammouth is an OpenCode fork;
  Docker-managed custom workload base, no semver pin — issue #254)
- **Entrypoint**: `mammouth-entrypoint` (seeds favorites, then `exec mammouth`)
- **Auth**: `credential@1` for `api.mammouth.ai` (`name: MAMMOUTH_API_KEY`, `proxyManaged: true`,
  `inject` as `Authorization: Bearer`) — kit-spec v3
- **Tools**: installs the same tools as the other kits (JDK, Maven, Docker CLI, kubectl, Helm, Apache Kafka CLI, Bruno CLI, MCP Inspector CLI, ctx7, skills)
- **Config**: `~/.config/mammouth/opencode.jsonc` + `~/.config/mammouth/AGENTS.md`

The configuration lives under `~/.config/mammouth/` (XDG app `mammouth`):

- **Model**: `deepseek/deepseek-flash` (DeepSeek V4.1 Flash) as default; additional providers `zai` (GLM-5.3-Flash/GLM-5.3 as well as the **free** GLM-4.7-Flash via `ZAI_API_KEY`, `sbx secret set zai`) and `mistral` (Mistral-hosted GLM-5.3 `zai-glm-5-3` via `MISTRAL_API_KEY`, `sbx secret set mistral`). The model picker starts with the same **Favorites** section as OpenCode (DeepSeek V4.1 Flash/V4 Pro, GLM-5.3-Flash/GLM-5.3/GLM-4.7-Flash (free) via Z.AI, Mistral-hosted GLM-5.3), seeded in `~/.local/state/mammouth/model.json` (Mammouth is an OpenCode fork, same schema; existing favorites/order are preserved, missing seed models are added on every start). The seed runs **in the entrypoint** (`mammouth-entrypoint` → `seed-mammouth-model-favorites.py`) and during the image build — not via lifecycle `startup`, because that runs only **after** the TUI starts and Mammouth writes back its in-memory state (without favorites). Changes to `model.json` while the TUI is running take effect only after a Mammouth restart.
- **IntelliJ/Kubernetes/Docker/Browser MCP**: via the sbx MCP Gateway (`mcp-gateway_<tool>`); since `sbx` does not know Mammouth as an
  agent integration, the gateway is **explicitly** wired in the kit (`mcp` block in `opencode.jsonc` →
  `http://mcp-gateway.docker.internal/mcp`, `Bearer proxy-managed`, issue #139) — no direct `mcp.idea` config
- **Plugins**: startup checks + auto session (identical to OpenCode, since fork)
- **PATH**: `mammouth` binary resolved via symlink `/usr/local/bin/mammouth`; `JAVA_HOME` via Dockerfile `ENV` (v3)

**Installation** — the image `docker.io/domboeckli/sbx-mammouth` bakes Mammouth during the **image build**, pinned to
**v1.18.31.2** (`ARG MAMMOUTH_VERSION` in `mammouth-agent/mammouth-agent.dockerfile`, run as user `agent`;
pin via Renovate `mammouth-ai/code`; `local-test-kits.py --validate-only` warns about a newer
GitHub release) and creates a symlink `/usr/local/bin/mammouth` so the entrypoint finds the
agent. Manually needed only if the sandbox is already running:

```bash
curl -fsSL https://code.mammouth.ai/install.sh | VERSION=1.18.31.2 bash
```

**Update/Uninstall:** `mammouth upgrade` or `mammouth uninstall`.

> **Auth / Secret / Verification:** see [Authentication and Secrets](auth-secrets.md) — API key, `sbx secret set mammouth`, placeholder check.

### Mistral Vibe Agent Kit

[Mistral Vibe](https://github.com/mistralai/mistral-vibe) is Mistral's open-source coding agent (Python CLI,
PyPI `mistral-vibe`). Since `sbx` has no built-in `mistral-vibe` agent and Vibe is not a pre-built
`docker/sandbox-templates` image, `mistral-vibe-agent/` contains its **own sandbox kit**
(v3 workload, name `mistral-vibe`) — following the [Docker guide](https://docs.docker.com/guides/mistral-vibe-sandbox/):

- **Base image**: own pinned image `docker.io/domboeckli/sbx-mistral-vibe:<vibe-version>` — built from
  `docker.io/sbx/shell-docker-image` + `uv tool install mistral-vibe==<pin>` (see `mistral-vibe-agent/mistral-vibe-agent.dockerfile`).
  Published **multi-arch (linux/amd64 + linux/arm64)** via
  `.github/workflows/build-and-publish-mistral-vibe-image.yml`: one **native** runner per architecture
  (`ubuntu-latest` / `ubuntu-24.04-arm`), per-arch image with the architecture in the **repo name**
  (`docker.io/domboeckli/sbx-mistral-vibe-amd64` / `-arm64`), then manifest merge into the multi-arch index under
  `docker.io/domboeckli/sbx-mistral-vibe` (`docker buildx imagetools create`; `uv tool install` does not run under QEMU arm64).
- **Launch**: Dockerfile `ENTRYPOINT [vibe-entrypoint]` — the wrapper starts the curation proxy, then executes `vibe --agent auto-approve`.
- **Auth**: kit-declared service `mistral` → `MISTRAL_API_KEY` (built-in service `mistral`, sentinel
  `proxy-managed`, proxy injects `Authorization: Bearer` for `api.mistral.ai`).
- **Startup model GLM-5.3-Flash (Z.AI)**: `spec.yaml` pins `VIBE_ACTIVE_MODEL=glm-flash` (the env layer wins,
  a persisted `/model` switch does not leak into the next start); `~/.vibe/config.toml` sets
  `active_model = "glm-flash"` and defines
  Z.AI as an OpenAI-compatible provider (`[[providers]]` `zai` → `https://api.z.ai/api/paas/v4`, `ZAI_API_KEY`;
  `[[models]]` `glm-flash` → `glm-5.3-flash`). **GLM-5.3 (flagship) is also directly selectable via Z.AI**
  (alias `glm-5.3` → `glm-5.3`, same provider/key; ~10x price, stronger on agent/coding benchmarks), as is
  the **free GLM-4.7-Flash** (alias `glm-4.7-flash`, lightweight, 200K context).
  All of them are available **only directly at Z.AI** (not via Mistral); kit service `zai`
  (`sbx secret set zai`, key: https://z.ai/manage-apikey/apikey-list).
- **Alternative without Z.AI key**: Mistral hosts GLM 5.3 itself (`zai-glm-5-3`, alias `glm`, provider `mistral`,
  same `MISTRAL_API_KEY`) — selectable in the TUI via `/model`.
- **Config**: `~/.vibe/config.toml` (MCP gateway at `http://mcp-gateway.docker.internal/mcp` + GLM provider/models),
  `~/.vibe/hooks.toml` + `~/.config/sandbox-kit/vibe-mcp-guard.py` (read-only guard for the IntelliJ MCP tools,
  since `auto-approve` bypasses the permission system) and `~/.vibe/AGENTS.md`.
- **Tools**: the same as the other kits (JDK, Maven, Docker CLI, kubectl, Helm, Apache Kafka CLI, Bruno CLI, MCP Inspector CLI, ctx7, skills).

> **Model availability (important):** **GLM-5.3-Flash** (`glm-5.3-flash`), **GLM-5.3** (`glm-5.3`), and
> **GLM-4.7-Flash** (`glm-4.7-flash`, free) are available directly at Z.AI (`api.z.ai`, provider `zai`, `ZAI_API_KEY`, `sbx secret set zai`) — **not via
> Mistral**. Via Mistral (la Plateforme), only **`zai-glm-5-3`** and **`zai-glm-5-2`** are available (provider
> `mistral`, `MISTRAL_API_KEY`). The default is GLM-5.3-Flash via the Z.AI provider; `glm` (Mistral-hosted
> `zai-glm-5-3`) is the key-free alternative.

> **Image publish:** The image is built in CI (multi-arch amd64+arm64; native runners + `imagetools create`). The e2e workflow
> calls the (also manually startable via `workflow_dispatch`) `build-and-publish-mistral-vibe-image.yml` as a
> `publish-image` job **before** the scenario matrix. Via `e2e`, it is pushed only on **push to `master`/`main`** (`push: true`);
> on branches, `schedule`/nightly, and `workflow_dispatch`, the build only runs (`push: false`) — the `e2e` scenario then builds
> the **local kit directory**. A **manual** `workflow_dispatch` of `build-and-publish-mistral-vibe-image`
> can also push branch tags with `push: true` (default). The **freshly built branch image** is checked by the build job itself:
> it loads it (`load`) and compares `vibe --version` in the image with `ARG VIBE_VERSION`
> (`docker run --entrypoint vibe <img> --version`). Manually: workflow `Publish Mistral Vibe image` → *Run workflow*.
>
> **Tags:** `master`/`main` → `<pin>` (= `ARG VIBE_VERSION`) **and** `latest`. Branch tags (only on manual `workflow_dispatch`
> with `push: true`) are `<pin>-<branch-slug>.<YYYYMMDDHHMMSS>` + moving tag `<branch-slug>`; the `e2e` build on
> branches pushes nothing. The `e2e` scenario uses the release tag `<pin>` on `master` push (image ref
> `<IMAGE_PREFIX>/sbx-mistral-vibe:<pin>`), otherwise (`schedule`, branches) the local kit directory. The pin is in
> `mistral-vibe-agent/mistral-vibe-agent.yaml` (`args.version.default`) and in the Dockerfile (`ARG VIBE_VERSION`).
>
> **Local (Windows host):** IntelliJ run config **`build-and-publish-mistral-vibe-image`** (builds + pushes) — tag like the
> feature branch build (`<pin>-<branch-slug>.<timestamp>`, semver) **plus** moving tag `local`.
>
> Build + push + load locally:
> ```powershell
> python local-test\build-and-publish-mistral-vibe-image.py
> ```
> Push only:
> ```powershell
> python local-test\build-and-publish-mistral-vibe-image.py --no-load
> ```
> Build only:
> ```powershell
> python local-test\build-and-publish-mistral-vibe-image.py --build-only
> ```
> In addition to pushing to the registry, the image is loaded into the **local Docker daemon** (second,
> cached build).
> Prerequisite: `docker` (Docker Desktop) with `docker login` (push to Docker Hub). The Vibe pin and
> `args.version.default` in the descriptor are updated together by Renovate (PyPI `mistral-vibe`).

> **Auth / Secret / Verification:** see [Authentication and Secrets](auth-secrets.md#mistral-authentication) — `sbx secret set mistral`, placeholder check.


### Pi Coding Agent Kit

See [pi-agent.md](pi-agent.md) for the Pi kit (layout, config, credentials, start, build & publish, troubleshooting).

### Claude Code Configuration

`~/.claude/settings.json` contains:

- **Model**: `claude-sonnet-4-6` as default (`"model"`). Additionally secured via env variables
  (`ANTHROPIC_DEFAULT_SONNET_MODEL` + `ANTHROPIC_MODEL` via kit `environment.variables`) so the template
  cannot overwrite settings.json with a default model (Opus 5).
- **IntelliJ MCP**: via the sbx MCP Gateway (`mcp__mcp-gateway__<tool>`), no direct `mcpServers.idea` config
- **StatusLine**: `bash ~/.claude/statusline.sh` – shows model, context tokens, cost, changed lines, and session duration
- **SessionStart hook**: runs the sandbox checks and passes the report as a system message
  (StatusLine + hooks are in `managed-settings.json` under `/etc/claude-code/` – highest precedence,
  template-safe, no settings race at startup, see [session-start-hook-fix.md](session-start-hook-fix.md))
- **Permission allowlist (canonical: `permissions.yaml`)**: see section "Restrict IntelliJ MCP access"

> **Note:** The entrypoint `claude-entrypoint` merges the kit fields from `settings.kit.json` (and the
> MCP gateway in `~/.claude.json`) **before** CLI start — among others `defaultMode: default` (so `permissions.ask`
> applies to the K8s write/exec tools) and the permission lists. The model is additionally enforced firmly via the
> env variables. After changes to the kit, rebuild the image (`build-and-publish-claude-v3-image`).

The StatusLine (`~/.claude/statusline.sh`) is installed during the sandbox build from
[dboeckli/ai-agent-skills](https://github.com/dboeckli/ai-agent-skills).
