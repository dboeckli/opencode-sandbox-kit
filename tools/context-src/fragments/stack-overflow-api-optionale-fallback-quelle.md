## Stack Overflow API (optional fallback source)

Stack Overflow is the **last source** in the lookup hierarchy (SO-1). It is **never** used via
`websearch`/`webfetch` (SO-3) — only as a direct API call against `api.stackexchange.com`.

Triggers (SO-4) are concrete error patterns with an **empty Context7 result** (and other
sources): exception stack traces, build failures, plugin conflicts.

Before **every API call**, the AI explicitly asks the user for permission (SO-2):

> "Context7 returns no results. May I search Stack Overflow?"

The call happens only after consent, e.g.
`curl "https://api.stackexchange.com/2.3/search?site=stackoverflow" -H "Authorization: Bearer $STACKOVERFLOW_API_KEY"`.
API docs: **locally in `~/stackexchange-api.md`** (compact endpoint table, generic
parameters, API version `api_revision`) — offline, saves context. Read detailed docs (all parameters per
method) in `~/stackexchange-api-detail.md` only when needed; fetch the website
https://api.stackexchange.com/docs only when anything is unclear.
Without a registered secret (`sbx secret set stackoverflow`) or without consent, the call
is not executed.
