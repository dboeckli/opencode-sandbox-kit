# References

- [Debugging, Analyzing & Logging](debugging-analysis-logging.md)
- [Kubernetes-MCP-Server](mcp/kubernetes-mcp-server.md)
- [Docker-MCP-Server (Host)](mcp/docker-mcp-server.md)
- [Browser-MCP-Server (Playwright, Firefox)](mcp/browser-mcp-server.md)
- [MCP-Gateway: Trust-Boundary & lokale Mitigationen](mcp/mcp-gateway-security.md)
- [IntelliJ MCP Port-Analyse](mcp/intellij-mcp-port.md)
- [Session-Start-Hook-Fix (Claude)](session-start-hook-fix.md)
- [sbx CLI Offline-Referenz](../../opencode-v3-agent/files/home/sbx-cli.md) (`~/sbx-cli.md` in der Sandbox — generiert aus der Release-Binary; Version siehe Header)
- [Contributing](../../CONTRIBUTING.md) — issue-first, AI-contribution policy, conventions
- [GitHub Repo](https://github.com/dboeckli/opencode-sandbox-kit) (kanonisch)
- [Docker Sandbox Kits](https://docs.docker.com/sandboxes/kits/migrate/)
- [Kit Spec Reference](https://docs.docker.com/sandboxes/kits/migrate/)
- [Docker Blog — AI Coding Agent Horror Stories: Security Risks](https://www.docker.com/blog/ai-coding-agent-horror-stories-security-risks/)


Offizielle Docker-Doku für Sandbox-Kits, Templates und Custom Agents:

- **`~/sbx-cli.md`** — **Offline-Referenz der sbx CLI** (alle `--help`-Outputs, generiert aus der
  Release-Binary; identische Kopien in allen Kit-Bundles, Version siehe Datei-Header)
- [Base images / Templates](https://docs.docker.com/sandboxes/kits/author/base-images/) — Custom Template-Images bauen (Base-Images, Dockerfile)
- [Kits](https://docs.docker.com/sandboxes/kits/migrate/) — Kit-Übersicht (`kind: mixin` vs. `kind: sandbox`)
- [Kit Reference](https://docs.docker.com/sandboxes/kits/migrate/) — spec.yaml-Felder (`sandbox`, `network`, `credentials`, `commands`, `agentContext`)
- [Kit Examples / Tool Mixins](https://docs.docker.com/sandboxes/kits/author/tool-mixins/) — Beispiel-Kits
- [Build an Agent](https://docs.docker.com/sandboxes/kits/author/build-an-agent/) — eigenes Agent-Kit bauen (Amp-Tutorial)
