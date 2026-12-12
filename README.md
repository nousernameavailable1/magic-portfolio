# Talal Kadli's Portfolio

This repository contains the source for [talal.kadli.org](https://talal.kadli.org), a personal
portfolio built with Next.js, React, TypeScript, PostgreSQL, and Once UI.

## Features

- Portfolio, projects, blog, gallery, notes, statistics, wall, and utility pages
- MDX-backed blog posts and project case studies
- Password-protected public routes with per-route access and map visibility controls
- Private admin area for notes, wall moderation, site text, route settings, and fakemail aliases
- PostgreSQL-backed content, visitor statistics, reactions, and configuration
- Dynamic metadata, RSS, sitemap, robots, and Open Graph image generation
- Docker and Caddy configuration for self-hosting

## Local development

Use Node.js 22 and PostgreSQL 16. Run `npm ci`, then follow the
[database and configuration guide](docs/database.md) before `npm run dev`.
Public route permissions require an initialized database. Use a dedicated
development database and keep real credentials out of Git.

## Content and configuration

- Site content: `src/resources/content.tsx`
- Theme and sharing settings in `src/resources/once-ui.config.ts`
- Blog posts: `src/app/blog/posts/*.mdx`
- Project case studies: `src/app/projects/projects/*.mdx`
- Public route defaults in `src/lib/route-registry.ts` and effective permissions in `src/lib/public-routes.ts`

Open `/admin` to manage the site. Repository MDX is trusted executable content. Keep visitor submissions and editable database text out of the MDX compiler.

## Quality checks

```sh
npm run lint
npm run typecheck
npm test
python -B -m unittest discover -s deploy/host-agent -p "test_*.py"
npm run build
```

Development startup and the production build generate the code metrics consumed by the Statistics page.

## Self-hosted deployment

The image workflow publishes both the website and host bridge for `linux/amd64` and
`linux/arm64`. The same image tags work on x86 hosts and ARM hosts such as OCI A1;
Docker selects the matching architecture when pulling. Website and bridge builds run
in parallel on native `ubuntu-24.04` (AMD64) and `ubuntu-24.04-arm` (ARM64) runners,
without QEMU. Separate caches are kept per image and architecture. After all builds
succeed, publish jobs combine their digests, verify both platforms, and update the
commit-SHA and `latest` tags.

Use the [database and configuration guide](docs/database.md) for a fresh installation
or an upgrade. Back up the existing database, provision the two application roles
and run migrations before serving traffic with the new image. See the
[Fakemail setup guide](docs/fakemail.md) for optional Cloudflare Email Routing.

For read-only container logs and a fixed **Pull latest & deploy** button in the admin
sidebar, follow the [Docker host bridge setup](deploy/host-agent/README.md). The bridge
runs in a separate Compose project and accepts authenticated requests over a private
Docker network. GitHub Actions publishes its prebuilt image to GHCR, so the VM only
needs the bridge Compose file and environment settings. No systemd service or Docker
socket mount in the site is required.

For an existing `portfolio-site` deployment, the [unified Compose migration](docs/host-unified.md)
combines the site and bridge in one file while preserving existing volumes. The
bridge uses a profile so it remains running during updates it performs.

## Credits and license

The interface is based on [Magic Portfolio](https://once-ui.com/products/magic-portfolio) by
[Once UI](https://once-ui.com). The project remains subject to the
[CC BY-NC 4.0 license](LICENSE), including its attribution and non-commercial-use requirements.
