# Changes from the 12 December 2026 audit

This is the implementation record for the [codebase audit](audits/2026-12-12-full-codebase-audit.md).
[Commit ae8eaaf](https://github.com/nousernameavailable1/magic-portfolio/commit/ae8eaaf67eb8785f84f2c19ef350c46ac10cb4d6) implemented the changes below. Issues 01, 05, 29 and 46 were excluded. See the [archive index](audits/README.md) for revision-specific links.
The [database upgrade guide](database.md) covers the required configuration,
role provisioning and migration order before deployment.

## Access, data and deployment

| Issue | Change |
| --- | --- |
| 02 | Blog, project and related listings check effective child permissions and pass summaries to cards. Article bodies are read for authorized detail pages. |
| 03 | A policy lookup failure blocks managed requests with HTTP 503. A previously allowed response cannot substitute for a new version check. |
| 04 | RSS filters posts and varies on the visitor cookie. Protected responses are private and uncached. |
| 06 | Fresh Wall settings require manual review. Migration 021 disables the known default suffix and replaces it with a random value. Existing custom settings are preserved. |
| 07 | Bootstrap separates database administration, migration ownership and application access. The website only receives the application password. |
| 08 | The protected layout and server pages use the request-scoped admin check. Administrative API handlers verify sessions independently. |
| 09 | The shared pool handles idle connection errors and limits connection, statement, query and idle transaction time. |
| 10 | The Caddy example overwrites the forwarded address. All rate limits use the same validated peer address. A CDN needs an explicit trusted proxy configuration. |
| 11 | Bounded local maps handle bursts. Production also uses expiring PostgreSQL counters across restarts and replicas. Keys are HMACs. |
| 12 | Page cookies use a dedicated signing secret and rotate when the site password changes. |
| 13 | Admin sessions have individual database IDs. Logout revokes the session, checks the response and handles network failures. |
| 14 | The access form accepts managed same-origin destinations after URL normalization. |
| 15 | Framing, referrer, MIME and base policies are enforced. The broader content policy runs in report-only mode. |
| 16 | Production startup validates required credentials and rejects placeholders, weak values and secret reuse. |
| 17 | The visitor tracker observes navigation. Visits are rate-limited, deduplicated for 30 minutes and pruned after 90 days. |
| 18 | Public JSON handlers bound the stream, validate the media type and reject invalid objects. Server Actions also have an explicit size limit. |
| 19 | Wall submissions check limits and shape before moderation. Database failures return a controlled response. |
| 20 | Route settings use atomic partial updates. The editor applies the returned state and tracks pending changes per route. |
| 21 | About collections have revision checks. A stale write receives HTTP 409 and the draft stays available. |
| 22 | Note reads authorize the same record that supplies the body. Saves and deletions require the expected revision. |
| 23 | A repeated ride receipt recovers the original result only when name, rating and review match. |
| 24 | Old invoice templates retain all original items. Optional presets fill only the remaining space up to 50. |
| 25 | Alias creation reserves an operation ID before contacting Cloudflare. Reconciliation checks the exact rule identity and destination. |
| 26 | Expiration uses bounded workers, request deadlines, leases and retry delays. The dashboard exposes pending cleanup without promising a fixed completion time. |
| 27 | Versioned SQL runs outside the app under a transaction lock. Migration checks cover required columns, permissions, key indexes and the policy trigger. |
| 28 | The bridge waits for Compose readiness and checks the running website's database-backed readiness endpoint before reporting success. |

## Interface and content

| Issue | Change |
| --- | --- |
| 30 | Gallery photos open with keyboard-accessible buttons. The dialog supports previous, next, Escape and focus return. |
| 31 | Terminal input has a visible focus indicator. |
| 32–34 | Slugs retain separators during typing. Public notes ignore private passwords. Loading, saving and unsaved draft controls prevent accidental overwrites. |
| 35 | Leaving a changed invoice draft prompts for confirmation. Publishing a ride invoice requires a separate confirmation. |
| 36–37 | Message previews use the active filtered page. Error, loading and empty states are distinct, with a retry action. |
| 38–39 | Alias validation is shared. Alias deletion, Wall deletion and reaction clearing require confirmation. |
| 40 | Both moderation boards support search, total counts and cursor navigation. |
| 41 | The Wall sorts and counts the entire approved collection before paging. Independent reaction states prevent overlapping refreshes. |
| 42 | The admin map and navigation share a definition that includes Host. |
| 43 | Corrected the project tutorial title spacing, SEO filenames and password guidance. Other inherited tutorial content remained for a separate documentation review. |

## Performance, maintenance and CI

| Issue | Change |
| --- | --- |
| 44 | One metrics snapshot is generated on development startup and production build. Statistics and the portfolio case study read it. |
| 45 | The final image uses standalone output, explicit MDX, local fonts and operational scripts. CI checks for required assets and accidental inclusion of raw app source. |
| 47 | The template project has a summary and a playable video. The video was re-encoded from 14.12 MiB to 2.27 MiB and uses no preload. |
| 48 | Server-only MDX indexes are sorted once per production process. React shares lookups during each request. |
| 49 | Page text queries select the required keys. Structured About entries live in dedicated versioned records. |
| 50 | A transactional database trigger changes the permission version. Unchanged requests reuse the parsed policy after confirming its version. |
| 51–52 | Shared responsive views replace duplicate markup. Unused maps, heading helpers and template sections were removed. The uncached `/api/check-auth` endpoint remains for possible external clients. |
| 53 | The three About managers share collection editing and request logic. Admin lists and draft safeguards also use shared hooks. |
| 54 | Public and admin pages share palette, spacing, typography and breakpoint values. Redundant visibility and layout overrides were removed. |
| 55 | Admin lists query bounded pages with server-side filters. Notes and invoices fetch full documents on open. Lists never return password hashes. |
| 56 | Recent Wall queries limit rows before counting reactions. Moderation SQL is shared, visit writes are atomic and random selection avoids sorting the full pool. The visitor index supports cleanup. The existing reaction index was retained pending representative production query plans. |
| 57 | Invoice generation measures text and totals, preflights pagination, streams output and reuses formatters. Local Noto fonts cover Arabic, Chinese and common emoji at the cost of additional server assets. |
| 58 | Hidden dashboards pause polling. Visible dashboards check logs every 30 seconds and poll progress every five seconds during updates. The bridge caches log snapshots and browser history has byte and entry limits. |
| 59 | The registry supplies navigation, locking, listing, indexing and inheritance. Regression tests compare the static Proxy matcher with registered routes. |
| 60 | Pull requests run generated-type checks, lint, tests, database checks and a standalone build without publishing images. Dependency versions, Docker digests, nested Dependabot coverage and disposable image names are explicit. |

## Local verification recorded on 12 December 2026

- Production builds, standalone HTTP checks, generated TypeScript checks, Biome, SCSS compilation, Node tests and Python bridge tests passed.
- Disposable in-memory PostgreSQL covered fresh setup, repeated migrations, upgrade from the original 20 migrations, role restrictions, outage behavior and reconnection. The upgraded fixture contained 240 Wall records and 55 notes.
- Browser checks covered keyboard photo viewing, global Wall sorting, permission-filtered listings, note editing and pagination, the mobile menu and responsive widths from 320 to 1440 pixels.
- An 11-page PDF fixture exercised 50 maximum-price line items, multilingual names, high totals and a long multiline note. Cloudflare tests used simulated responses.
- The separate PostgreSQL 16 CI job and the Docker bridge smoke test are the most reliable checks for the real deployment. They were not run on this laptop. No live credentials, DNS records, database or deployment were changed.
