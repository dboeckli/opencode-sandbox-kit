#!/usr/bin/env python3
"""Enrich the MCP sidebar tokens with per-server tool counters.

Input:
  - stdin: the gateway ``tools/list`` response (JSON or SSE; tool names are
    extracted with a regex so both shapes work).
  - argv[1]: the agent permission config (``opencode.jsonc`` with a ``"permission"``
    object).
  - argv[2]: the base tokens from ``mcp-check.sh`` (``name:STATUS`` ...).

Output:
  The same tokens, but the four MCP entries become
  ``name:STATUS:allow:ask:total`` (other tokens pass through unchanged).
  On any parse problem the base tokens are returned unchanged.

The effect of each tool is computed from the permission block (last matching
rule wins, default ``deny``) and the tool is grouped by server prefix:
``docker_*`` -> Docker, the Kubernetes prefixes -> Kubernetes, everything else
-> IntelliJ/IDE. This matches ``permissions.yaml`` exactly because the config
is generated from it.
"""
import fnmatch
import json
import re
import sys

K8S_PREFIXES = (
    "pods_", "namespaces_", "events_", "resources_", "nodes_", "helm_",
    "api_resources_", "projects_", "configuration_", "vm_", "tekton_",
    "kiali_", "netobserv_", "kcp_",
)
GROUPS = ("gateway", "idea", "k8s", "docker")
TOKEN_TO_GROUP = {
    "mcp-gateway": "gateway",
    "mcp-idea": "idea",
    "mcp-k8s": "k8s",
    "mcp-docker": "docker",
}


def server_of(name):
    if name.startswith("docker_"):
        return "docker"
    if name.startswith(K8S_PREFIXES):
        return "k8s"
    return "idea"


def load_permission(path):
    """Return the ``permission`` object from a JSONC file, or None."""
    try:
        with open(path, encoding="utf-8") as f:
            text = f.read()
    except OSError:
        return None
    try:
        start = text.index('"permission"')
        open_idx = text.index("{", start)
    except ValueError:
        return None
    depth = 0
    in_str = False
    esc = False
    for i in range(open_idx, len(text)):
        c = text[i]
        if in_str:
            if esc:
                esc = False
            elif c == "\\":
                esc = True
            elif c == '"':
                in_str = False
        else:
            if c == '"':
                in_str = True
            elif c == "{":
                depth += 1
            elif c == "}":
                depth -= 1
                if depth == 0:
                    try:
                        return json.loads(text[open_idx:i + 1])
                    except ValueError:
                        return None
    return None


def effect_of(name, permission):
    effect = "deny"
    key = "mcp-gateway_" + name
    for rule, value in permission.items():
        if fnmatch.fnmatchcase(key, rule):
            effect = value
    return effect


def main():
    if len(sys.argv) < 3:
        print(sys.argv[2] if len(sys.argv) > 2 else "")
        return 0
    cfg, base = sys.argv[1], sys.argv[2]
    raw = sys.stdin.read()
    names = sorted({m for m in re.findall(r'"name"\s*:\s*"([^"]+)"', raw)})
    permission = load_permission(cfg) if names else None
    if not names or permission is None:
        print(base)
        return 0

    counts = {g: {"allow": 0, "ask": 0, "deny": 0, "total": 0} for g in GROUPS}
    for name in names:
        eff = effect_of(name, permission)
        for group in ("gateway", server_of(name)):
            counts[group]["total"] += 1
            if eff in counts[group]:
                counts[group][eff] += 1

    out = []
    for token in base.split():
        parts = token.split(":")
        name = parts[0]
        status = parts[1] if len(parts) > 1 else "FAIL"
        group = TOKEN_TO_GROUP.get(name)
        if group:
            c = counts[group]
            out.append(f"{name}:{status}:{c['allow']}:{c['ask']}:{c['total']}")
        else:
            out.append(token)
    print(" ".join(out))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
