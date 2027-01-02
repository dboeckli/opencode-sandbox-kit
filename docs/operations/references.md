# References

- [Debugging, Analyzing & Logging](debugging-analysis-logging.md)
- [Kubernetes MCP server](mcp/kubernetes-mcp-server.md)
- [Docker MCP server (host)](mcp/docker-mcp-server.md)
- [Browser MCP server (Playwright, Firefox)](mcp/browser-mcp-server.md)
- [MCP gateway: trust boundary & local mitigations](mcp/mcp-gateway-security.md)
- [IntelliJ MCP port analysis](mcp/intellij-mcp-port.md)
- [Session start hook fix (Claude)](session-start-hook-fix.md)
- [sbx CLI offline reference](../../opencode-v3-agent/files/home/sbx-cli.md) (`~/sbx-cli.md` in the sandbox — generated from the release binary; version see header)
- [Contributing](../../CONTRIBUTING.md) — issue-first, AI-contribution policy, conventions
- [GitHub Repo](https://github.com/dboeckli/opencode-sandbox-kit) (canonical)
- [Docker Sandbox Kits](https://docs.docker.com/sandboxes/kits/migrate/)
- [Kit Spec Reference](https://docs.docker.com/sandboxes/kits/migrate/)
- [Docker Blog — AI Coding Agent Horror Stories: Security Risks](https://www.docker.com/blog/ai-coding-agent-horror-stories-security-risks/)


Official Docker docs for sandbox kits, templates, and custom agents:

- **`~/sbx-cli.md`** — **offline reference of the sbx CLI** (all `--help` outputs, generated from the
  release binary; identical copies in all kit bundles, version see file header)
- [Base images / Templates](https://docs.docker.com/sandboxes/kits/author/base-images/) — building custom template images (base images, Dockerfile)
- [Kits](https://docs.docker.com/sandboxes/kits/migrate/) — kit overview (`kind: mixin` vs. `kind: sandbox`)
- [Kit Reference](https://docs.docker.com/sandboxes/kits/migrate/) — spec.yaml fields (`sandbox`, `network`, `credentials`, `commands`, `agentContext`)
- [Kit Examples / Tool Mixins](https://docs.docker.com/sandboxes/kits/author/tool-mixins/) — example kits
- [Build an Agent](https://docs.docker.com/sandboxes/kits/author/build-an-agent/) — building your own agent kit (Amp tutorial)
