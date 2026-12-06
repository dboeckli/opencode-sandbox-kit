# Lazy MCP-Tools aktivieren (#378)

> Kommentar-Entwurf für Codeberg-Issue #378. Direktes Posten ist derzeit blockiert
> (Codeberg-Konto gesperrt — API/UI antworten mit „account is prohibited/suspended").
> Nach Entsperrung kann dieser Text unverändert an #378 gepostet werden.

---

**Ablauf: lazy MCP-Tools aktivieren (#378)**

Der Proxy bietet standardmäßig nur `default` (core/nav, ~22 Tools) plus die Meta-Tools
`search_tools` und `enable_group` an. `lazy`-Gruppen werden erst auf Zuruf freigeschaltet.

**Aktivierung**

1. Natürlichsprachig an den Agenten, z. B. „Aktiviere die Kubernetes-Tools" / „Enable the
   debugger group".
2. Der Agent ruft `mcp-gateway_enable_group` mit `{ "name": "k8s" }` auf — Gruppen:
   `debugger`, `db`, `inspections`, `k8s`, `docker`.
3. Der Proxy ergänzt die Tool-Schemas und sendet `notifications/tools/list_changed`; der
   Client lädt `tools/list` neu → die Tools sind ab dann aufrufbar (weiterhin gemäß
   `allow`/`ask`).
   - Unklar, in welcher Gruppe ein Tool liegt? `mcp-gateway_search_tools` mit Suchbegriff.

**Voraussetzungen**

- Der Server muss angehängt sein (`--static-mcp idea,k8s,docker` bzw.
  `sbx mcp load k8s --sandbox …`) — sonst aktiviert die Gruppe 0 Tools.
- Scope = **MCP-Session**: gilt für die aktuelle Sitzung; ein neuer Agent-Start beginnt
  wieder mit nur `default`.

**Dauerhaft statt on demand**

In `permissions.yaml` `visibility: lazy` → `default` setzen,
`python tools/gen-mcp-permissions.py --generate`, Image neu bauen.

**Policy**

`enable_group`/`search_tools` sind in `permissions.yaml` als `allow` hinterlegt — sonst
würde die client-seitige Permission `enable_group` blocken.
