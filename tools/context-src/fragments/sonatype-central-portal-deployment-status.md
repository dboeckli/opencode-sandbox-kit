## Sonatype Central Portal (Deployment-Status)

Die Central Portal API (`https://central.sonatype.com`) und das Legacy-Nexus
(`https://oss.sonatype.org`) sind aus der Sandbox erreichbar (allow-list). Der User Token
(**Base64** aus `username:password`, erzeugen unter https://central.sonatype.com/account) wird
proxy-managed als `SONATYPE_TOKEN` gesetzt (`echo $SONATYPE_TOKEN` zeigt `proxy-managed`).
Registrieren via `sbx secret set sonatype`; das Credential-Binding fuer `central.sonatype.com`
und `oss.sonatype.org` ist noetig. Der Proxy injiziert `Authorization: Bearer`.

```bash
curl -s -H "Authorization: Bearer $SONATYPE_TOKEN" \
  "https://central.sonatype.com/api/v1/publisher/status?id=<deployment-id>"
```
