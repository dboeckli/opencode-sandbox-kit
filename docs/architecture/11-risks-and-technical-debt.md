# 11. Risks and Technical Debt

## Risks

| Risk | Impact | Mitigation / status |
|------|--------|---------------------|
| MCP permission whitelist is an agent guardrail, not a sandbox boundary (Issues #150, #229) | A sandbox process can bypass agent tool policy via direct JSON-RPC to the gateway or `mcp-inspector --cli` | Documented; relies on network policy and host-side server configuration |
| Kubernetes MCP runs with `read_only = false` and `denied_resources` for `Secret` disabled (required by Helm toolset) | `resources_get`/`resources_list` can read cluster Secrets (`base64 .data`) | Development clusters only — production is a no-go; see [kubernetes-mcp-server.md](../operations/mcp/kubernetes-mcp-server.md#security-in-brief) |
| Host MCP servers (Docker MCP is host-root-equivalent, K8s read-write/exec) | Broad host capabilities reachable from the sandbox | Permission policy (`ask` for writes), curated tool groups, explicit user approval per call |
| Proxy-managed secrets | Misconfigured `inject` rules or allowlisted domains could leak credentials | Allowlist is explicit per descriptor; bindings required per service |
| Mutable image tags (`<basever>`, `:latest`, `:local`) | Re-publishing silently changes what a tag points to | Documented; use dated tag/digest for base image, `<slug>.<ts>` for feature builds |
| Cloud sandboxes skip git identity | Agent commits lack identity in cloud environments | Descriptor `git-identity@1` is `optional` |
| Host ports and kubeconfig exposure | Avoided by design (Issue #163) | Not in allowlist; gateway-only access |

## Technical debt

- **Docs structure and duplication** (Issue #340): large AGENTS/README/INSTALL, duplicated kit `context.md` (~66–99 % shared lines), duplicated pins across docs — being addressed by Issues #347–#351.
- **Six copies of shared scripts/docs** inside kit bundles (required by per-kit `files/home` mapping) are kept consistent only by drift checks; generated `context.md` is planned (#350).
- **Kit always-loaded profiles** (`*/files/home/**/AGENTS.md`/`CLAUDE.md`) are near-duplicate hand-maintained files; a generator is a follow-up candidate.
- **Link check coverage** currently checks inline markdown links only and only in `--validate-only`; CI coverage and generator checks are planned (#351).
- **Manual steps** remain for host MCP server registration, secret registration, and host-side image publishes.
- **Docs language**: documentation and agent instructions are English-only (Issue #261); no German copies are maintained.

See also [mcp-gateway-security.md](../operations/mcp/mcp-gateway-security.md), [troubleshooting.md](../operations/troubleshooting.md).
