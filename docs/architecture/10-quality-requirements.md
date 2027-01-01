# 10. Quality Requirements

## Verification strategy

| Layer | Mechanism | Where |
|-------|-----------|-------|
| Kit validity | `sbx kit validate ./<kit>/` via kit builder (offline probe fallback) | `local-test-kits.py --validate-only` |
| Drift | Generator `--check` runs, script-copy equality, pin consistency across docs/workflows/Dockerfiles, context/profile pointer markers, link checks | `local-test-kits.py --validate-only` and `--checks-only` (CI `drift` job) |
| Pins / updates | Version checks against npm/PyPI/GitHub/Docker registries; docs pins compared to latest and to each other | `local-test-kits.py --validate-only` |
| Runtime e2e | Kit build, sandbox creation, startup checks incl. MCP client wiring (`MCP_CHECK_DEEP=1`), cleanup — for all six scenarios | `local-test-kits.py [scenario] [--ci]` / `.github/workflows/e2e.yml` |
| Builds | Image build + publish scripts/workflows verify the CLI version inside the built image against the Dockerfile `ARG` | `build-and-publish-*-image.{py,yml}` |
| Docs | Internal relative markdown link check; generated-report drift checks; offline-doc version checks | `local-test-kits.py` (see `docs/operations/testing.md` after Issue #349) |

## Quality scenarios

- **Drift**: a new/removed gateway tool changes `permissions.yaml` or the report → `gen-mcp-permissions.py --check` fails until configs/report are regenerated.
- **Pin mismatch**: a doc pin differs from another canonical doc or from the Dockerfile → pin check fails with the exact files to update.
- **Broken internal link**: moving a doc without updating links → relative-link check fails.
- **Image regression**: CLI in the built image differs from the pin → build job fails.
- **Sandbox wiring regression**: MCP gateway, permissions, startup checks verified per scenario in e2e (CI) or via IntelliJ run configurations locally.

Details and command reference: [README — Automatisierter Kit-Test](../../README.md#automatisierter-kit-test), [local-test-kits.py](../../local-test/local-test-kits.py).
