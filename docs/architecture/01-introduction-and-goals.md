# 1. Introduction and Goals

## Purpose

`opencode-sandbox-kit` provides reproducible Docker Sandbox workloads (Kit-Spec v3, `kind: workload`) for AI coding agents: OpenCode v3, OpenCode 2, Claude Code v3, Mammouth Code, Mistral Vibe and Pi Coding Agent. Each workload ships pre-baked Java/Maven tooling, agent configuration, curated MCP access to host systems (IntelliJ, Kubernetes, Host Docker, Browser) and a deny-by-default network policy. See [Architecture overview](README.md) and [GLOSSARY](../../GLOSSARY.md).

## Quality goals

| Goal | How it is pursued |
|------|-------------------|
| Reproducibility | Pinned base image and CLI versions, pinned plugin dependencies, committed lockfiles, Renovate-managed pins |
| Security by default | Deny-by-default network policy, proxy-managed credentials, read-only MCP whitelist, no host ports or kubeconfig in the sandbox |
| Single source of truth | `permissions.yaml`, descriptors, Dockerfile `ARG`s and generators; drift checks in `local-test-kits.py` |
| Developer experience | One `sbx run` per kit, local test scenarios via IntelliJ run configurations or CLI |
| Maintainability | Six kits share base image, tooling scripts and generated docs; checks catch drift |

## Stakeholders

- **Maintainer** — evolves kits, pins, MCP policy and CI.
- **Developers** — run sandboxes against their projects; see [installation.md](../operations/installation.md) and [prerequisites.md](../operations/prerequisites.md).
- **Agents inside the sandbox** — consume staged `context.md` and MCP tools; see [AGENTS](../../AGENTS.md) and the kit `context.md` files.
