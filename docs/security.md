# Security maintenance

Use the [architecture map](architecture.md) to find the entry point for a change. Follow the [release procedure](database.md#release-procedure) to deploy a fix or roll back. A published image reaches the VM only when the operator updates it.

## User access

| Access | What is checked | Lifetime and revocation |
|---|---|---|
| [Administrator](../src/lib/admin-auth.ts) | Configured admin identity and `ADMIN_PASSWORD` at sign-in. A cookie signed with `ADMIN_SESSION_SECRET` must refer to an active `admin_sessions` row. | Up to seven days. Sign-out revokes the individual session. Rotating the signing key invalidates existing cookies. Changing the password alone does not revoke issued cookies. |
| [Public page](../src/lib/page-auth.ts) | One shared `PAGE_ACCESS_PASSWORD` unlocks locked routes. A key derived from that password and `PAGE_SESSION_SECRET` signs the page cookie. | One hour. Changing either value invalidates existing page cookies. |
| [Private note](../src/lib/note-auth.ts) | The server checks the individual password against a salted scrypt hash. The cookie is tied to the note ID and hash, with a path scoped to the slug. | One hour. Replacing the password hash invalidates prior access. The enclosing route can also require the site password. |

These are independent checks. An administrator uses the protected editor to manage private notes. The public reader still checks its own permissions. The compatibility endpoint `/api/check-auth` returns a private, uncached page-auth response.

## Where access is enforced

- [Proxy](../src/proxy.ts) checks enabled state, effective locks and the page cookie on matched public routes. It returns 503 when policy is unavailable. The client RouteGuard controls rendering. Listing and navigation settings govern discovery.
- [Protected admin pages](../src/lib/require-admin.ts) check the session on the server. Admin API handlers check independently. Public handlers serving protected resources need their own [route checks](../src/lib/public-api.ts). Validate the body and authorize the requested resource before reading or changing it.
- [Uber's Server Action](../src/app/uber/actions.ts) checks the route and visitor session inside the action, validates form fields and applies rate limits before persistence. Check each new action at its own entry point.
- Repository MDX can execute expressions. Only compile reviewed repository content. Render notes, editable text and visitor submissions as data. Avoid including private material in metadata, logs, previews or examples.

## Credentials and service access

Keep secrets server-side and out of source control, browser bundles, screenshots and logs. Use a separate secret for each purpose and replace example placeholders. [Database credentials](database.md#credential-requirements) separate bootstrap, migration ownership and runtime access. Rotate role passwords through the provisioning procedure and update the matching service settings together.

- The [Fakemail guide](fakemail.md) separates a temporary DNS setup token, a scoped routing token and the cleanup worker's bearer secret. The site needs no personal inbox password.
- The [host bridge](../deploy/host-agent/README.md) uses a private network and an authenticated, fixed API. Its read-only socket mount still grants Docker management privileges. Keep the socket, deployment directory and registry credentials out of the website. Publish no bridge ports. A compromised website can expose its bridge token. Rotate affected credentials on both sides and review deployment activity after suspected compromise.
- The website image runs as the Node image's non-root user. Its Next.js cache is writable. Shipped content and public files are root-owned. Review bind mounts and Compose user overrides separately.

## Login limits and forwarding

Admin and page logins each allow 10 requests per address and 100 across addresses in 15 minutes. The limiter runs before credential parsing and counts successes. Excess attempts return HTTP 429 with `Retry-After`. [Rate limits](../src/lib/rate-limit.ts) combine bounded local counters with atomic PostgreSQL counters in production. Shared keys use HMACs. Traffic triggers bounded expiry cleanup. Development and temporary database outages retain local limits.

Keep port 3000 private behind Caddy. The [example](../Caddyfile.example) overwrites `X-Forwarded-For` with the immediate peer. The app validates the last entry. A CDN can cause visitors to share a bucket. Review trusted proxy settings **and** the forwarded header before relying on per-visitor addresses behind a CDN.

## Logs and retention

Authentication and admin mutations emit structured `portfolio.audit` events with action, time and status. Permission changes record the path and settings. Limit access to logs, deployment transcripts and backups. Both production examples rotate up to three 5 MB files per regular service. The separate and unified bridge definitions each specify two 5 MB files for the bridge.

Visits are counted at most once per visitor cookie per 30 minutes. Navigation can start another interval. Admin traffic is excluded. Traffic triggers bounded hourly batches removing visits and inactive visitors older than 90 days. See [visitor analytics](../src/lib/visitor-analytics.ts).

## Dependency review

[Validation](../.github/workflows/validate.yml) runs `npm audit --audit-level=high` before image builds. [Dependabot](../.github/dependabot.yml) checks npm, Actions and both Dockerfile locations weekly. Review advisories, the resolved lockfile and application impact with each update. Use `npm run lint` for a check. `npm run lint:staged` includes `--write` and may edit files.

The [18 November 2026 watcher decision](audits/README.md#sass-watcher) explains the Sass override. Reassess it with the next Sass or watcher update. Keep release-specific verification and historical rollback notes in the [archive](audits/README.md).
