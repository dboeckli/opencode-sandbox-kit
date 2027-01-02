## Docker CLI

`docker` CLI is installed and connects to the isolated Docker daemon inside the sandbox microVM. Use it to build/pull/run containers. The Docker socket is not the host socket.

> **Host Docker access:** via a **local Docker MCP server** (`mcp-server-docker-dboeckli` PyPI wheel via `uvx`, registered host-side
> with the sbx MCP Gateway) — no open `2375` port. The tools run through the gateway and are
> gated by the permission whitelist (read-only `allow`, write `ask`). See `docs/operations/mcp/docker-mcp-server.md`
> (Issue #165). Note: the whitelist is an agent guardrail, not a network boundary — the gateway itself is reachable
> from the sandbox via `curl` (residual risk, Issue #229).

Also includes the **docker compose** plugin (`/usr/local/lib/docker/cli-plugins/docker-compose`) — `docker compose up` works for projects with `compose.yaml`.

**sbx CLI** (on the host via PowerShell): `--help` outputs of the pinned version offline at `~/sbx-cli.md` (kit bundle `files/home/sbx-cli.md`, version see header); commands/manuals also via `npx ctx7 docs /docker/docs <query>` (docs `main`, not the pin).
