## GitHub Packages Maven

Maven-Builds mit Artifacts aus GitHub Packages (`maven.pkg.github.com`) funktionieren ohne manuelle Auth:
Das Kit schreibt beim Start `~/.m2/settings.xml` mit einem `<proxies>`-Block (`gateway.docker.internal:3128` —
Maven muss **durch den Sandbox-Proxy routen**) und dem Server `github`
(`<password>${env.GITHUB_MAVEN_TOKEN}</password>`), und importiert die Proxy-CA in die JDK-`cacerts`. Der Proxy
injiziert den klassischen `github-maven`-PAT als `Authorization: Bearer` bei Requests an `maven.pkg.github.com`
(`scheme: basic`-Injection wird vom Proxy nicht unterstützt). `gh` selbst nutzt weiterhin das separate
`github`-OAuth-Token. Nur echte Maven-Builds sind repräsentativ — `mvn dependency:get` ignoriert
settings-`<proxies>` (401 dort ist ein Fehlalarm).
Docs: `npx ctx7 docs /cli/cli <query>` (GitHub CLI).
