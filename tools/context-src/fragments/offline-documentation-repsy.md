## Offline documentation (Repsy)

Repsy documentation (Maven/Helm/NuGet/Npm/PyPI/Cargo/Docker on `repo.repsy.io`) is **not
available in Context7**. The Hugo Markdown source is available offline in the checkout
`~/docs/repsy-docs/` (shallow clone of https://github.com/repsyio/repsy-docs, installed via
`setup.install`).

When Repsy documentation is needed: **read directly from the Markdown source** (more token-efficient than
HTML-parsing the website), e.g.:

```bash
ls ~/docs/repsy-docs/content/            # maven, helm, nuget, npm, pypi, cargo, go, ruby, docker, ...
grep -r "repo.repsy.io" ~/docs/repsy-docs/content/maven/
```

Update (if newer docs are expected):

```bash
git -C ~/docs/repsy-docs pull --ff-only --quiet
```
