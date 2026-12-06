#!/bin/sh
# Sandbox entrypoint for the pi-agent kit.
#
# Start the curated MCP proxy and repoint the kit's mcp-gateway entry at it
# before Pi reads its mcp.json (fail-open), then launch Pi.
set -e
sh /home/agent/.local/bin/sbx-mcp-curator-start.sh pi || true
exec pi "$@"
