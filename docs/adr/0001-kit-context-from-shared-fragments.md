# Kit context generated from shared fragments and kit deltas

Status: accepted

Each kit's `context.md` is generated from a shared fragment pool (`tools/context-src/fragments/`) plus a per-kit delta (`tools/context-src/kits/<kit>.md`) by `tools/gen-kit-context.py`. Fragments are logical blocks shared by the big kits; kit deltas list fragments and hold agent-specific sections; placeholder substitution (`{{MCP_PREFIX}}`, `{{AGENT_CONFIG_DIR}}`) covers the only justified per-kit differences. The five big kits use normalized wording and one section order; `pi-agent` keeps its own condensed delta with only the truly shared fragments. A drift check (`--check`) runs in `--validate-only` and the CI drift job (`--checks-only`).

## Considered Options

- **Six hand-maintained `context.md` files** — rejected: duplicated content drifted across kits (~66–99 % shared lines).
- **Template framework (conditionals/includes)** — rejected: more machinery than needed; the simple fragment list plus placeholder substitution covers all kit differences and keeps review diffs readable.
- **One fragment per heading** (the previous 48-fragment extraction, including `-2` near-duplicate variants) — rejected: preserved historical wording drift and made the pool harder to maintain; consolidated into logical blocks with the `-2` variants merged.

## Consequences

- Editing a shared rule means editing one fragment and regenerating all six `context.md` files; `python tools/gen-kit-context.py --check` fails on drift.
- Kit-specific differences (MCP tool prefix, config paths, permission mechanism, startup-check mechanism, agent docs) stay visible in kit deltas rather than hidden behind conditionals.
- Normalizing wording and section order across the big kits was a deliberate wording change; `pi-agent` stays condensed and only references shared fragments where identical.
