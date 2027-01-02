## SonarCloud (CI result queries)

The SonarCloud web API (`https://sonarcloud.io`) is reachable from the sandbox (allow-list).
The API token is set proxy-managed as `SONAR_TOKEN` (placeholder `proxy-managed`;
`echo $SONAR_TOKEN` never shows the real key). Create a token at
https://sonarcloud.io/account/security, register via `sbx secret set sonarcloud`.
The proxy injects `Authorization: Bearer` on requests to `sonarcloud.io`. **No**
`sonar-scanner` runs in the sandbox — result queries only; scans stay in CI.

Examples (`<key>` = SonarCloud project key, e.g. `dboeckli_rest-mvc`):

```bash
curl -s -H "Authorization: Bearer $SONAR_TOKEN" \
  "https://sonarcloud.io/api/qualitygates/project_status?projectKey=<key>"
curl -s -H "Authorization: Bearer $SONAR_TOKEN" \
  "https://sonarcloud.io/api/issues/search?componentKeys=<key>&resolved=false"
curl -s -H "Authorization: Bearer $SONAR_TOKEN" \
  "https://sonarcloud.io/api/measures/component?component=<key>&metricKeys=coverage,code_smells,bugs,vulnerabilities"
```

## Sonatype Central Portal (deployment status)

The Central Portal API (`https://central.sonatype.com`) and Legacy Nexus
(`https://oss.sonatype.org`) are reachable from the sandbox (allow-list). The user token
(**Base64** of `username:password`, create at https://central.sonatype.com/account) is
set proxy-managed as `SONATYPE_TOKEN` (`echo $SONATYPE_TOKEN` shows `proxy-managed`).
Register via `sbx secret set sonatype`; the credential binding for `central.sonatype.com`
and `oss.sonatype.org` is required. The proxy injects `Authorization: Bearer`.

```bash
curl -s -H "Authorization: Bearer $SONATYPE_TOKEN" \
  "https://central.sonatype.com/api/v1/publisher/status?id=<deployment-id>"
```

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
