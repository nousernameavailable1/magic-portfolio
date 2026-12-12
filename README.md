# Talal Kadli's Portfolio

This repository contains the source for [talal.kadli.org](https://talal.kadli.org), a personal
portfolio built with Next.js, React, TypeScript, PostgreSQL, and Once UI.

## Start here

Use Node.js 22 and a dedicated PostgreSQL 16 database. Follow [local development](docs/database.md#local-development) from a fresh clone. It covers dependency installation, separate setup and app credentials, migrations and startup. Managed pages require a working database.

| I want to… | Guide |
|---|---|
| Trace a request, submission or invoice | [Architecture and feature map](docs/architecture.md) |
| Edit the site, publish MDX or add photos | [Content and publishing](docs/content.md) |
| Add a page or change who can see it | [Route and publishing checklist](docs/content.md#publishing-checklist) |
| Change the schema | [Writing a migration](docs/database.md#writing-a-migration) |
| Review access, credentials and log retention | [Security maintenance](docs/security.md) |
| Install, upgrade or roll back | [Deployment layouts](docs/database.md#deployment-layouts) and [release procedure](docs/database.md#release-procedure) |
| Set up optional services | [Fakemail](docs/fakemail.md), [separate host bridge](deploy/host-agent/README.md) or [unified Compose](docs/host-unified.md) |
| Check historical findings and fixes | [Audit and release archive](docs/audits/README.md) |
| Work with a coding agent | [Repository instructions](AGENTS.md) and [UI conventions](.agents) |

## What the site does

- Serves a portfolio, project case studies, blog, gallery, notes, statistics and an anonymous Wall. Routes have separate listing and password settings.
- Generates metadata, Open Graph images, RSS and a sitemap. The blog and projects use versioned MDX. **Repository MDX is trusted executable content.** Keep visitor submissions and database text out of the MDX compiler.
- Provides private tools at `/admin` for site text, structured About entries, notes, random messages, permissions and Wall and Uber moderation.
- Manages invoice drafts, numbering, publication and PDFs. Named Uber reviews can generate invoices with individual receipt links.
- Stores application data and visitor statistics in PostgreSQL. Optional integrations manage Cloudflare email aliases, container logs and operator-triggered deployments.

## Quality checks

The repository recommends the Biome editor extension. Start with the relevant checks from the project root.

| Command | Scope and effects |
|---|---|
| `npm run lint` | Checks `src` and selected root configuration with Biome. |
| `npm test` | Runs the Node test files in `scripts/`. |
| `python -B -m unittest discover -s deploy/host-agent -p "test_*.py"` | Runs Python bridge unit tests without a Docker daemon. Use `python3` where appropriate. |
| `npm run typecheck` | Runs Next type generation before TypeScript with no JS output. |
| `npm run dev` or `npm run build` | Generates `public/site-code-metrics.json` for Statistics and the case study, then starts development or produces a production build. |
| `npm run lint:staged`, `npm run format`, `npm run biome-write` | Can rewrite tracked files. Inspect the resulting diff. |
| `npm run optimize:gallery` | Can replace matching AVIF files. Read the [gallery workflow](docs/content.md#gallery) first. |

[PR validation](.github/workflows/validate.yml) runs dependency, type, lint and unit checks. It also provisions disposable PostgreSQL, checks migrations and permissions, builds and starts the standalone app and checks readiness. The [separate](deploy/host-agent/README.md#verification) and [unified](docs/host-unified.md#verification) Docker smoke tests are opt-in.

## Self-hosted deployment

Pushes to `main` run validation before the [image workflow](.github/workflows/docker-image.yml) publishes to GHCR. The VM updates separately.

The image workflow publishes both the website and host bridge for `linux/amd64` and
`linux/arm64`. The same tags work on AMD64 and ARM64 hosts such as OCI A1.
Docker selects the matching architecture when pulling. Website and bridge builds run
in parallel on native `ubuntu-24.04` (AMD64) and `ubuntu-24.04-arm` (ARM64) runners,
without QEMU. Separate caches are kept per image and architecture. After all builds
succeed, publish jobs combine their digests, verify both platforms, and update the
commit-SHA and `latest` tags.

Start with the [deployment guide](docs/database.md#deployment-layouts). Choose the standard site for a deployment without the bridge. The **Pull latest & deploy** button operates on the image tags configured on the host. A pinned release stays pinned until the Compose file changes.

## Credits and license

The interface is based on [Magic Portfolio](https://once-ui.com/products/magic-portfolio) by
[Once UI](https://once-ui.com). The project remains subject to the
[CC BY-NC 4.0 license](LICENSE), including its attribution and non-commercial-use requirements.
