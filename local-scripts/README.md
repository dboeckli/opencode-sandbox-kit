# local-scripts

Host-side setup/utility scripts (**PowerShell, Windows**). They run **on the Windows host** —
not in the sandbox and not in CI.

Distinction from the other script locations:

| Location | Runs where | Purpose |
|----------|------------|---------|
| `local-test/` | Host | local tests/validation (Python, `--validate-only`, image builds) |
| `local-scripts/` | Host | local setup/utility (PowerShell) |
| `*/files/home/.local/bin/` | Sandbox | tooling/agent config *in* the sandbox |
| `.github/workflows/scripts/` | CI | pipeline helpers |

## Scripts

| Script | Purpose |
|--------|---------|
| `install-kubernetes-mcp-server.ps1` | install [`containers/kubernetes-mcp-server`](https://github.com/containers/kubernetes-mcp-server) as a native Windows binary (Issue #40) |
| `configure-kubernetes-mcp-server.ps1` | write `config.toml` in **stdio mode** (default full scope: read-write, toolsets `core,config,helm`; host kubeconfig, `log_file=stderr`), for `sbx mcp add --command`; requires an existing installation |

## Usage

```powershell
# install pinned version (Renovate-tracked; default: %USERPROFILE%\.local\bin, PATH is set)
.\local-scripts\install-kubernetes-mcp-server.ps1

# specific version / always latest
.\local-scripts\install-kubernetes-mcp-server.ps1 -Version vX.Y.Z
.\local-scripts\install-kubernetes-mcp-server.ps1 -Version latest

# without PATH entry
.\local-scripts\install-kubernetes-mcp-server.ps1 -AddToPath:$false

# write config.toml (after installation; fails without an installation)
.\local-scripts\configure-kubernetes-mcp-server.ps1
```

Prerequisites: Windows, PowerShell 5.1+, internet access (GitHub Releases).
Configuration and start of the server: see [`docs/operations/mcp/kubernetes-mcp-server.md`](../docs/operations/mcp/kubernetes-mcp-server.md).
