#!/usr/bin/env python3
"""Enrich the MCP sidebar tokens with curated per-server tool counters (Issue #378).

Input:
  - argv[1]: the kit runtime policy (``~/.config/sandbox-kit/mcp-policy.json``) with
    a precomputed ``counts`` block: ``servers`` (idea/k8s/docker) + ``gateway``,
    each split by visibility (``default``/``lazy``/``never``).
  - argv[2]: the base tokens from ``mcp-check.sh`` (``name:STATUS`` ...).

Output:
  The same tokens, but the four MCP entries become
  ``name:STATUS:allow:ask:total:lazy`` where
    allow/ask/total = default-advertised tools (what the model sees now),
    lazy            = tools available on demand via ``curator_enable_group``.
  Other tokens pass through unchanged; on any problem the base tokens are
  returned unchanged.

The counts come from the generated policy (permissions.yaml -> groups), so they
reflect the curated surface instead of the raw gateway catalog.
"""
import json
import sys

TOKEN_TO_SERVER = {
    "mcp-idea": "idea",
    "mcp-k8s": "k8s",
    "mcp-docker": "docker",
    "mcp-browser": "browser",
}


def load_counts(path):
    try:
        with open(path, encoding="utf-8") as f:
            data = json.load(f)
    except (OSError, ValueError):
        return None
    counts = data.get("counts")
    return counts if isinstance(counts, dict) else None


def bucket_for(counts, name):
    if name == "mcp-gateway":
        return counts.get("gateway")
    server = TOKEN_TO_SERVER.get(name)
    if server is None:
        return None
    return (counts.get("servers") or {}).get(server)


def main():
    if len(sys.argv) < 3:
        print(sys.argv[2] if len(sys.argv) > 2 else "")
        return 0
    policy_path, base = sys.argv[1], sys.argv[2]
    counts = load_counts(policy_path)
    if not counts:
        print(base)
        return 0

    out = []
    for token in base.split():
        parts = token.split(":")
        name = parts[0]
        status = parts[1] if len(parts) > 1 else "FAIL"
        bucket = bucket_for(counts, name)
        if bucket is None:
            out.append(token)
            continue
        default = bucket.get("default", {})
        lazy = bucket.get("lazy", {})
        out.append(
            f"{name}:{status}:{default.get('allow', 0)}:{default.get('ask', 0)}:"
            f"{default.get('total', 0)}:{lazy.get('total', 0)}"
        )
    print(" ".join(out))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
