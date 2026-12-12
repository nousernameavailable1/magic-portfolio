<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Working on this portfolio

Start with the [README](README.md). The block above is maintained by Next.js. Keep project instructions outside its markers. Check that installed guides match the lockfile after dependency updates.

## Find the owner of a change

- `src/app/` contains public pages, `admin/` screens, `api/` handlers and the Uber Server Action. `src/components/` holds shared and feature UI. Follow the [UI conventions](.agents).
- `src/lib/` owns permissions, sessions, database access and feature logic. See the [architecture map](docs/architecture.md) before changing a workflow.
- `src/resources/` contains identity, metadata, theme and fonts. For copy, About entries, gallery assets and MDX, check [content ownership](docs/content.md) first. Admin overrides can take precedence over files.
- `migrations/` and `scripts/` own schema changes, checks and generated metrics. `deploy/host-agent/` is a separate Python service. Operational instructions start in the [deployment guide](docs/database.md#deployment-layouts).

## Check the affected boundaries

- For managed routes, review `src/lib/route-registry.ts`, parents, navigation, `src/proxy.ts` matchers, saved settings, direct links, listings, RSS and sitemap. Check `scripts/test-permissions.mjs`. Keep admin navigation in `src/lib/admin-navigation.ts`.
- Check authorization at each protected server entry point. Keep page, note and administrator sessions separate. Preserve revision checks on edits. Compile only trusted repository MDX. See [security maintenance](docs/security.md).
- For schema changes, add a new numbered SQL migration. Review `scripts/schema.mjs`, role grants, sequences and [repeatability checks](docs/database.md#writing-a-migration). Keep DDL out of web requests.
- Use placeholders in examples. Keep privileged credentials out of the web process and secrets out of logs and Git. Never give the site access to the Docker socket.

## Keep documentation current

Before finishing any implementation, check whether it changes what users, contributors or operators need to know. If it does, update the relevant documentation in the same change. Cover new or changed behavior, routes, permissions, configuration, commands, migrations and deployment steps where applicable.

Use the [README](README.md#start-here) to find the relevant guide. Update affected examples and links, and verify them against the implementation. If a new workflow needs a guide, link it from the README. Leave accurate documentation and historical records alone. Internal changes that leave guidance accurate need no documentation edits.

## Choose checks that fit the change

Read the [check list](README.md#quality-checks). For prose, inspect links and `git diff --check`. For MDX, check frontmatter, component names, slugs and permission fixtures. For behavior, start with relevant unit tests.

`npm run typecheck` generates types. Development and build commands generate metrics. `lint:staged`, `format`, `biome-write` and `optimize:gallery` can modify tracked files. Review the diff and preserve unrelated work.

**On this laptop**, avoid long or complex tests such as starting Docker containers or using a Linux VM unless the user asks or approves. When real deployment validation matters, explain that isolated PostgreSQL and Docker integration tests are the most reliable checks. This local preference leaves the repository's CI jobs unchanged.
