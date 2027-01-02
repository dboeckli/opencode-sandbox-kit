# Images and Versions

## Canonical base image pin

**Canonical base image pin (Renovate-managed; build source of truth is the Dockerfile `FROM`):**
`docker.io/sbx/shell-docker-image:20261216-6ebceacf01903b57db212148dc476e460d6dccf0@sha256:acdaac118191ea782e4a8e566935c66eb782349eee80853c1b40f0a86c1314ac` (dated tag + digest).

All six kits build on the Docker-managed `docker.io/sbx/shell-docker-image` base (nightly rebuilds; Renovate updates tag and digest together, the dated tag shows the build date in the PR).

## Agent images and CLI pins

All kits are v3 workloads with their own image `<IMAGE_PREFIX>/sbx-<name>:<tag>`. CLI pins live in exactly one place: the `ARG` in each kit Dockerfile (Renovate-managed; Issue #184) — CI and tests read them from there. `<tag>` is the kit's CLI pin (`<basever>`):

| Kit | Image | CLI pin (Dockerfile `ARG`) | Notes |
|-----|-------|----------------------------|-------|
| OpenCode v3 | `docker.io/domboeckli/sbx-opencode:<basever>` | `OPENCODE_VERSION` (npm `opencode-ai`, 1.x) | v3 workload (Issue #242) |
| OpenCode 2 | `docker.io/domboeckli/sbx-opencode2:<basever>` | `OPENCODE2_VERSION` (npm `@opencode/cli`, 2.x) | v3 workload (Issue #266), V2 plugin API + `cli.json` |
| Claude Code v3 | `docker.io/domboeckli/sbx-claude:<basever>` | `CLAUDE_VERSION` (npm `@anthropic-ai/claude-code`) | v3 workload (Issue #242) |
| Mammouth Code | `docker.io/domboeckli/sbx-mammouth:<basever>` | `MAMMOUTH_VERSION` | v3 workload, CLI baked in, entrypoint `mammouth-entrypoint` |
| Mistral Vibe | `docker.io/domboeckli/sbx-mistral-vibe:<basever>` | `VIBE_VERSION` (PyPI `mistral-vibe`) | v3 workload, `uv tool install mistral-vibe==<pin>`, entrypoint `vibe-entrypoint` (starts curator, then `vibe --agent auto-approve`) |
| Pi Coding Agent | `docker.io/domboeckli/sbx-pi-agent:<basever>` | `PI_VERSION` (npm `@earendil-works/pi-coding-agent`) | v3 workload (descriptor + Dockerfile), entrypoint `pi`, no OpenCode in image |

`<slug>` = branch name (lowercase, non-alphanumeric → `-`); `<ts>` = UTC `YYYYMMDDHHMMSS` (semver prerelease, no `+`). The same logic lives in `.github/workflows/build-and-publish-<name>-image.yml` and `local-test/build-and-publish-<name>-image.py` (`<name>` = `opencode-v3`/`opencode2`/`claude-v3`/`mammouth`/`mistral-vibe`/`pi`).

**Registry (central switch):** all images live under `<IMAGE_PREFIX>/sbx-<name>:<tag>`. Default is the Docker Hub namespace `docker.io/domboeckli`; overridden by repo variable `vars.IMAGE_PREFIX` (CI) or env `IMAGE_PREFIX` (`local-test-kits.py` + `build-and-publish-*.py`).

## Tags and publish triggers

| Context | Trigger | Image tags / registry push |
|---------|---------|----------------------------|
| Local | run configuration `build-and-publish-<name>-image` | pushes `<basever>-<slug>.<ts>` + `:local` |
| CI — master/main | push/merge to `master` (via `e2e.yml`), `workflow_dispatch` on master | pushes `<basever>` + `:latest` |
| CI — feature branch (manual) | `workflow_dispatch` of `build-and-publish-<name>-image` (input `push`, default `true`) | pushes `<basever>-<slug>.<ts>` + `<slug>` (`push: false` = build only) |
| CI — feature branch (automatic) | push to branch → `e2e.yml` | **no push** (build only, `push: false`; scenario builds/runs the local kit directory) |
| CI — pull request | `pull_request` | **no image** — PRs only trigger `validate.yml` |

- `:local` is used by `local-test-kits-{opencode-v3,opencode2,claude-v3,mammouth,mistral-vibe,pi}` (default of `OPENCODE_V3_IMAGE_TAG`, `OPENCODE2_IMAGE_TAG`, `CLAUDE_V3_IMAGE_TAG`, `MAMMOUTH_IMAGE_TAG`, `VIBE_IMAGE_TAG`, `PI_IMAGE_TAG`).
- Release tag `<basever>` or remote `:latest` (`<basever>` = CLI pin from the Dockerfile `ARG`); start commands use `:latest`/`<tag>` rather than fixed release numbers.
- e2e scenario: on `master` push the release tag `<basever>` (built+published); on `schedule`/`workflow_dispatch` and branch pushes build-only, the scenario builds/runs the local kit directory (no registry pull). The build job verifies the freshly built branch image against the pin (`docker run --entrypoint <tool> <img> --version` == pin).

Properties:
- **Not content-addressed:** the tag only depends on `<basever>`; tool/CLI bumps do not change it — a master publish **overwrites** `<basever>` and `:latest`.
- Manually pushed feature-branch tags are unique via `<slug>.<ts>`; the moving `<slug>` tag points to the latest manual branch publish. `e2e` on branches (and `schedule`/`workflow_dispatch`) pushes nothing; `:latest` exists only on master.

Images must be published before the first start: CI via `.github/workflows/build-and-publish-<name>-image.yml` (`workflow_dispatch`, or called by `e2e.yml` on `master` push), locally via run configuration `build-and-publish-<name>-image`. Use `:local` for **local development** (see [development.md](development.md)), `:latest` for remote usage.

## Workflows and schedules

| Workflow | Triggers / schedule | Purpose |
|----------|---------------------|---------|
| `validate.yml` | `push`, `pull_request`, schedule every 2 days on even days at 18:00 UTC | Kit validation + offline drift checks (`--checks-only`) |
| `e2e.yml` | `push`, `workflow_dispatch`, schedule weekly on Monday at 00:00 UTC | End-to-end sandbox scenarios for all six kits; calls the build-and-publish workflows as `publish-image` jobs before the matrix |
| `build-and-publish-<name>-image.yml` | `workflow_dispatch` (input `push`), or called by `e2e.yml` (`workflow_call`; master push publishes, branches/schedule build-only) | Multi-arch image builds (linux/amd64 + linux/arm64 via native runners; Vibe builds per-arch repos and merges with `docker buildx imagetools create`); tags per the table above |

Image builds disable `provenance`/`sbom` (no attestation manifests, less package bloat). With `push: false` (branches, `schedule`), the build loads the image and verifies the baked-in tool version against the Dockerfile `ARG` (`docker run --entrypoint <tool> <img> --version`).

`python local-test/local-test-kits.py --validate-only` **warns** (yellow) about newer Docker Hub/npm versions and fails on drift of shared tooling/base pins.
