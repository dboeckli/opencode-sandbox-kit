# 4. Solution Strategy

## Core approach

1. **Six self-contained v3 workload kits** share one base image and one tooling install script, but each owns its descriptor, Dockerfile, agent config, entrypoint (where needed) and `context.md`. Differences are limited to the agent integration: CLI install, config file format, MCP wiring, permission syntax, startup-check mechanism.
2. **Generated and single-sourced artifacts** replace duplicated hand-maintained files:
   - `permissions.yaml` → six agent configs, `tools/mcp-curator/mcp-policy.json` and [permissions-report.md](../operations/mcp/permissions-report.md) via `tools/mcp-curator/gen-mcp-permissions.py`
   - descriptors → generated `network-policy.md` per kit via `tools/gen-network-policy-md.py`
   - pinned sbx CLI version → generated `sbx-cli.md` copies via `local-test/regenerate-sbx-doc.py`
   - kit `context.md` files: shared fragment pool (`tools/context-src/fragments/`) + kit deltas (`tools/context-src/kits/`) via `tools/gen-kit-context.py` ([ADR-0001](../adr/0001-kit-context-from-shared-fragments.md))
3. **Deny-by-default at every layer**: network policy allowlist, permission policy (last match wins), read-only MCP whitelist; write/exec tools are `ask` (or `deny` where no prompting exists).
4. **Credentials never enter the sandbox**: the proxy replaces the `proxy-managed` sentinel with the real secret on outbound requests.
5. **Host MCP access via the sbx MCP Gateway**: no host ports, no sockets, no kubeconfig mounted; an in-sandbox curation proxy narrows advertised tools.
6. **Drift caught mechanically**: `python local-test/local-test-kits.py --validate-only` (or `--checks-only` in CI) runs pin checks, generator `--check` runs, sync checks and link checks; e2e scenarios cover all six kits.

## Key trade-offs

- **Duplication over coupling for kit scripts**: identical copies of shared scripts inside each kit bundle (required because each kit's `files/home` mapping is self-contained) are kept in sync by a drift check.
- **Guardrails, not boundaries**: the MCP permission policy constrains agent tool calls, not direct JSON-RPC; see [Risks](11-risks-and-technical-debt.md).
- **Moving tags**: image tags are not content-addressed; a master publish overwrites `<basever>` and `:latest`.

Decisions with ADR potential are recorded in [docs/adr/](../adr/README.md) (see [Architecture Decisions](09-architecture-decisions.md)).
