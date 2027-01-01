# 7. Deployment View

## Images and tags

- **Format**: `<IMAGE_PREFIX>/sbx-<name>:<tag>` (`<name>` = `opencode`, `opencode2`, `claude`, `mammouth`, `mistral-vibe`, `pi-agent`).
- **`IMAGE_PREFIX`**: central switch — GitHub Actions repo variable `vars.IMAGE_PREFIX` (default Docker Hub), env `IMAGE_PREFIX` in `local-test-kits.py` and `build-and-publish-*.py`, `args.imagePrefix` in mammouth/vibe descriptors.
- **`<basever>`**: the kit's CLI pin (e.g. `OPENCODE_VERSION` from the Dockerfile `ARG`).
- **`<slug>` / `<ts>`**: branch slug + UTC `YYYYMMDDHHMMSS` (semver prerelease, no `+`).

| Context | Trigger | Published tags |
|---------|---------|----------------|
| Local | IntelliJ run config `build-and-publish-<name>-image` | `<basever>-<slug>.<ts>` + `:local` |
| CI — master | push/merge to `master`, `workflow_dispatch` on master | `<basever>` + `:latest` |
| CI — feature branch (manual) | `workflow_dispatch` of `build-and-publish-<name>-image.yml` | `<basever>-<slug>.<ts>` + `<slug>` (or build-only with `push: false`) |
| CI — feature branch (e2e) | push to branch → `e2e.yml` | none (build-only; scenario runs local kit dir) |
| CI — PR | `pull_request` | no image (only `validate.yml`) |

Properties: tags are not immutable — a master publish overwrites `<basever>` and `:latest`. Feature-branch tags are unique via `<slug>.<ts>`.

Canonical pin locations: CLI versions in kit Dockerfile `ARG`s; base image dated tag + digest in the Dockerfiles (documentation copy in [docs/operations/images.md] — planned, Issue #349); Docker/Playwright MCP pins in `docs/mcp/*.md`; sbx CLI pin in workflows + generated `sbx-cli.md`.

## Secrets and credential binding

- Services are registered host-side with `sbx secret set <service>` (`github`, `github-maven`, `anthropic`, `context7`, `openrouter`, `google`, `mammouth`, `mistral`, `zai`, `stackoverflow`, `sonarcloud`, `sonatype`).
- Kit-declared services require a credential binding (domain allowlist) in `~/.config/sbx/credentials.yaml` (Windows: `%APPDATA%\sbx\credentials.yaml`) or interactive confirmation on first start.
- The descriptor declares `credentials[]` (`name`, `proxyManaged: true`, `inject`); the sandbox only gets the `proxy-managed` sentinel; the proxy injects the real value.
- Details: [INSTALL — Secrets](../../INSTALL.md#5-secrets-registrieren) and the auth sections in [AGENTS](../../AGENTS.md#github-authentication).

## Host prerequisites and MCP registration

- Host: Docker Desktop (Windows native or Ubuntu-WSL runtime), `sbx` CLI, KVM access for WSL2, optional IntelliJ IDEA MCP server on port 64615, host MCP servers for Kubernetes, Host Docker and Browser registered once with `sbx mcp add ...`.
- Sandbox start: `sbx run ./<kit>/ --skills=off --static-mcp idea,k8s,docker,browser` (workspace + optional read-only host Maven cache mount).
- Full procedure: [INSTALL](../../INSTALL.md), [prerequisites.md](../prerequisites.md), [docs/mcp/](../mcp/).
