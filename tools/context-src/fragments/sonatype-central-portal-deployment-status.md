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
