#!/bin/sh
# Sandbox entrypoint for the mistral-vibe-agent kit.
#
# Start the curated MCP proxy and repoint the kit's mcp-gateway entry at it
# before Vibe reads its config (fail-open), then launch Vibe in auto-approve mode.
set -e
sh /home/agent/.local/bin/sbx-mcp-curator-start.sh vibe || true
exec vibe --agent auto-approve "$@"
