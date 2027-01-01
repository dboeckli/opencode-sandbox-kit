# 2. Constraints

## Technical constraints

- **Host is Windows** (Docker Desktop native) or **Ubuntu-WSL**; all documented commands use PowerShell syntax.
- **`sbx` CLI >= v0.45** is required for Kit-Spec v3 workloads; `sbx` is not available inside the agent sandbox.
- **Kit-Spec v3 only**: all six kits are `kind: workload` with descriptor + Dockerfile; v1/v2 templates/kits are not combinable with them.
- **No direct host ports**: host MCP servers (IntelliJ, Kubernetes, Docker, Browser) are reachable only through the sbx MCP Gateway; host ports are deliberately not in the network allowlist (Issue #163).
- **No kubeconfig / host Docker socket** inside the sandbox; Kubernetes and Host Docker access go through host-side MCP servers.
- **Base image**: Docker-managed `docker.io/sbx/shell-docker-image` (dated tag + digest pinned, Renovate-managed); Docker CLI, Compose, Buildx, Python and Go come from it.
- **Image registry**: images live under `IMAGE_PREFIX` (default Docker Hub namespace `docker.io/domboeckli`); release tags are overwritten on `master` publishes.
- **No per-agent permission deviation**: all six kits derive permissions from one `permissions.yaml`.
- **`--skills=off` on every `sbx run`/`sbx create`**: the host shared-skills store is not mounted (trust boundary); kit skills are installed in the image/lifecycle.

## Organisational constraints

- Feature branches `feature/<issue>-<short-text>`; no direct pushes to `master`/`main`; repo hooks enforce branch naming.
- Commits, pushes and PRs require explicit user approval; AI attribution trailers are rejected by hooks.
- Issues/specs live in GitHub Issues (`gh`), managed with the conventions in [docs/agents/issue-tracker.md](../agents/issue-tracker.md).
- Documentation links must point to canonical URLs (see Issue #335).
- Local verification runs on the Windows host via IntelliJ run configurations ([README](../../README.md#testing-lokale-verifikation-per-intellij-run-configs)).

See also [docs/prerequisites.md](../prerequisites.md) for host and sandbox prerequisites.
