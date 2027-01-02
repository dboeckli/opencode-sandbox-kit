## GitHub Packages Maven

Maven builds with artifacts from GitHub Packages (`maven.pkg.github.com`) work without manual auth:
At startup the kit writes `~/.m2/settings.xml` with a `<proxies>` block (`gateway.docker.internal:3128` —
Maven must **route through the sandbox proxy**) and the server `github`
(`<password>${env.GITHUB_MAVEN_TOKEN}</password>`), and imports the proxy CA into the JDK `cacerts`. The proxy
injects the classic `github-maven` PAT as `Authorization: Bearer` on requests to `maven.pkg.github.com`
(`scheme: basic` injection is not supported by the proxy). `gh` itself continues to use the separate
`github` OAuth token. Only real Maven builds are representative — `mvn dependency:get` ignores
settings `<proxies>` (a 401 there is a false alarm).
Docs: `npx ctx7 docs /cli/cli <query>` (GitHub CLI).
