# 9. Architecture Decisions

Architectural Decision Records live in [docs/adr/](../adr/README.md) (convention: `NNNN-short-title.md`, added lazily when a decision is resolved). Consumer rules for engineering skills: [docs/agents/domain.md](../agents/domain.md).

Recorded ADRs:

- [ADR-0001: Kit context generated from shared fragments and kit deltas](../adr/0001-kit-context-from-shared-fragments.md)

Other decisions taken so far are documented in issues and in the canonical sources listed below; future ADRs should link these rather than duplicate them:

| Decision | Where recorded |
|----------|----------------|
| Kit-Spec v3 workloads for all six kits | Issues #242, #266 |
| Base image `docker.io/sbx/shell-docker-image` (dated tag + digest) | Issue #254 |
| CLI pins in Dockerfile `ARG` as single source of truth | Issue #184 |
| Host MCP access via sbx MCP Gateway, no host ports/kubeconfig | Issue #57, #163 |
| Permission policy from `permissions.yaml`, generated configs/report | [permissions.yaml](../../tools/mcp-curator/permissions.yaml), [docs/operations/mcp/permissions-report.md](../operations/mcp/permissions-report.md) |
| MCP curation proxy and lazy groups | [mcp-gateway-security.md](../operations/mcp/mcp-gateway-security.md), [tools/mcp-curator/gen-mcp-permissions.py](../../tools/mcp-curator/gen-mcp-permissions.py) |
| Plugin dependencies pinned with lockfiles and `npm ci` preinstall | Issues #290, #306 |
| Git identity via descriptor `git-identity@1` | [git-workflow.md](../operations/git-workflow.md) |
| Documentation structure: arc42 for architecture, operations separate | Issue #340 |
| Documentation canonical facts + semantic drift checks | Issue #362 |

When a new non-trivial decision is resolved, add an ADR here and link it from the affected chapter.
