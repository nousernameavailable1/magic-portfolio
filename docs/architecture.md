# How the portfolio works

The Next.js App Router serves the public site, admin workspace and HTTP endpoints. Most persistent state lives in PostgreSQL. Long-form articles, identity, theme and static assets ship with the release. To edit what appears on a page, start with [content ownership](content.md). For a 503 on managed pages, check [database readiness](database.md#verify-and-recover) first.

## Follow a request

1. Caddy forwards requests to the website on port 3000. For managed pages, [Proxy](../src/proxy.ts) checks the path against the [public registry](../src/lib/route-registry.ts) and [effective policy](../src/lib/public-routes.ts). PostgreSQL holds lock and listing overrides. A trigger changes the policy version on edits. The server checks this version before reusing a parsed policy.
2. A disabled managed route returns 404. A locked route without a valid page cookie is rewritten to `/access`. Unavailable policy returns 503. The admin site map writes partial changes through [the map endpoint](../src/app/api/admin/map/route.ts).
3. Pages load their own data via server helpers. Client controls use HTTP handlers or Server Actions for mutations. The [database pool](../src/lib/database.ts) uses the application role. Schema work runs separately through [migrations](database.md#writing-a-migration).
4. [Admin navigation](../src/lib/admin-navigation.ts) defines workspace links and the admin directory. `/admin` redirects to login or Wall moderation. Protected pages call [requireAdminSession](../src/lib/require-admin.ts). Handlers under [the admin API](../src/app/api/admin/) check sessions independently.

**Three kinds of access.** An administrator manages records through the workspace. A visitor with a site password session can open locked public routes. A private note requires its own note session even if the visitor has unlocked the section. See [session lifetimes and revocation](security.md#user-access).

## Publishing and editing

| Starting point | Flow |
|---|---|
| Blog or project | [The loader](../src/utils/utils.ts) reads MDX metadata and sorts by date. Cards and related lists use permitted summaries. Detail pages use the authorized article body and [MDX mapping](../src/components/mdx.tsx). [RSS](../src/app/api/rss/route.ts) filters posts for the visitor. The [sitemap](../src/app/sitemap.ts) uses indexable registry entries. |
| About entry | At `/admin/text`, the collection editors send the expected revision to `/api/admin/work-experience`, `/api/admin/studies` or `/api/admin/technical-skills`. [The collection API](../src/lib/about-api.ts) checks the revision before writing `about_collections`. A stale edit returns 409. [About](../src/app/about/page.tsx) reads the collections separately from editable text. |
| General copy | `/admin/text` uses `/api/admin/text` and [site text definitions](../src/lib/site-text.ts). Database overrides and defaults take precedence over built-in values. `/api/admin/finance` controls visibility of the finance section. Keep sensitive values out of examples and screenshots. |
| Notes | `/admin/notes` and `/api/admin/notes` manage [versioned notes](../src/lib/notes.ts). The public reader at `/notes/[slug]` checks the same record it displays. `/api/notes/[slug]/access` verifies the individual password and grants [note access](../src/lib/note-auth.ts). Bodies render as plain text. |
| Random messages | `/admin/messages` manages the pool through `/api/admin/messages`. [The public endpoint](../src/app/api/messages/random/route.ts) validates the optional category and [selects an active message](../src/lib/random-messages.ts). It returns 404 when no message matches. |

## Wall and Uber reviews

- **Wall.** [The Wall handler](../src/app/api/wall/route.ts) checks access and validates submissions. [Shared board logic](../src/lib/wall.ts) applies the Wall publishing settings. The public feed shows approved records. Reactions use `/api/wall/[id]/reaction` and a visitor cookie.
- **Uber.** [The review action](../src/app/uber/actions.ts) checks route access, rating, receipt ID, input lengths and submission limits. [Uber persistence](../src/lib/ride-invoices.ts) saves the review and any generated invoice in one transaction. A retry with the same receipt, name, rating and body can recover the result. Changed input on that receipt conflicts.
- **Moderation.** `/admin/wall` and `/admin/uber` use [shared moderation handlers](../src/lib/moderation-api.ts) through their respective admin APIs. Each board has its own instant-publishing settings. The Uber feed and rating aggregate use approved reviews. Invoice creation is independent of moderation.

## From draft to PDF

At `/admin/invoices`, the editor sends a [validated document](../src/lib/invoice-document.ts) to `/api/admin/invoices`. [Invoice operations](../src/lib/invoices.ts) check the draft revision on save and issue. Issuing assigns a number using the issue year's counter. Publishing makes the numbered document available through the public invoice routes. Voiding removes publication.

| Reader | Lookup and conditions |
|---|---|
| Admin | Internal invoice ID through `/api/admin/invoices/[id]` and its `/pdf` route, with an admin session |
| Public directory | `/invoice` lists published records. `/invoice/[invoiceNumber]` and its `/pdf` route require a published number and access to the section. |
| Uber receipt | With generation enabled at `/admin/uber/invoices`, a named review can create an issued invoice from the [template](../src/lib/ride-invoice-template.ts). The form returns `/uber/invoice/[token]` and its `/pdf` link. The invoice token differs from the review receipt ID. The linked invoice must be issued, sent or paid. |

Treat receipt URLs as private. Unpublishing a numbered invoice removes it from the public directory but can leave the Uber link usable. Check both access paths when changing visibility. The [PDF renderer](../src/lib/invoice-pdf.ts) uses [local Geist and Noto fonts](../src/resources/fonts/README.md) for multilingual text and emoji.

## Statistics and operations

- [Visitor tracking](../src/components/VisitorTracker.tsx) posts navigations to `/api/visits`. [Analytics](../src/lib/visitor-analytics.ts) deduplicates visits and prunes old records. Source metrics come from [a generated snapshot](../scripts/generate-site-code-metrics.mjs) shared by Statistics and the portfolio case study.
- `/admin/dashboard` uses [site status](../src/lib/site-status.ts) to compare the deployed revision with GitHub's `main`. Publishing images in GitHub Actions does not restart the VM.
- `/admin/host` uses `/api/admin/host` and [the private bridge client](../src/lib/host-agent.ts) for logs, progress and one fixed deployment operation. The [bridge](../deploy/host-agent/README.md) alone mounts the Docker socket. `/admin/vpn` is a placeholder for planned tools. The VPN article describes another deployment.
- `/admin/fakemail` uses `/api/admin/fakemail` and [alias management](../src/lib/fakemail.ts) to create literal Cloudflare forwarding rules. A separate worker calls `/api/internal/fakemail/cleanup` with its own credential. See [Fakemail operations](fakemail.md) for retries and verification.
- [Readiness](../src/app/api/ready/route.ts) checks the route-policy read. Verify public DNS, TLS, mail delivery and bridge access separately.
