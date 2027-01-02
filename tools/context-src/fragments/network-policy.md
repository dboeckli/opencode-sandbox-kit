## Network policy

Deny-by-default: the sandbox only reaches hosts on this kit's network allowlist. Check `{{AGENT_CONFIG_DIR}}/network-policy.md` (generated from the kit descriptor `network-policy@1`) before outbound requests (`curl`, `npm`, `git clone`, web search/fetch, ...) to avoid blocked calls. Anything not on the list is blocked (HTTP 403) by the sandbox proxy (`mcp-gateway`, the "mcp-gateway Connected" entry in the MCP list).
