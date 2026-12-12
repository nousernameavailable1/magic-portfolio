# Database setup and upgrade

The site checks PostgreSQL for the current route permissions on every request.
If that check fails, managed pages and readiness return HTTP 503. The web process
does not create or alter tables.

## Prepare configuration

Use a dedicated PostgreSQL 16 database for this site. On an existing installation,
back up the database and deployment files first. Keep the Compose project name,
named volumes, current database administrator password and reverse proxy settings.
Merge the new services and environment variables from `docker-compose.yml.example`
or `docker-compose.unified.yml.example`. For a new installation copy one example to
`docker-compose.yml`, copy `Caddyfile.example` to `Caddyfile` and customize the
hostname. Copy `.env.example` to `.env` only for a new deployment.

Replace every placeholder. Run `openssl rand -hex 32` separately for each new
database password, signing secret and optional integration token that you generate.
Obtain the Cloudflare token from Cloudflare.

| Variable | Used by |
| --- | --- |
| `POSTGRES_PASSWORD` | The existing `portfolio` database administrator and one-time bootstrap |
| `MIGRATION_PASSWORD` | The `portfolio_migrator` role which owns the application schema objects |
| `APP_DB_PASSWORD` | The `portfolio_app` role used by the website through `DB_PASSWORD` |
| `PAGE_SESSION_SECRET` and `ADMIN_SESSION_SECRET` | Independent signing keys of at least 32 characters |
| `PAGE_ACCESS_PASSWORD` and `ADMIN_PASSWORD` | Distinct visitor and administrator passwords of at least 12 characters |

Database passwords must be distinct and at least 16 characters. Leave unused
Cloudflare settings empty. When enabling Fakemail configure the full set in
[the routing guide](fakemail.md), including a separate cleanup secret. The
[private host bridge](../deploy/host-agent/README.md) needs a separate 64-digit
lowercase hexadecimal token in both services.

## First deployment or upgrade

Use the same release of the website image for `bootstrap`, `migrate` and
`portfolio`. On upgrade schedule a maintenance window, pause writes and stop the
old website and cleanup service before transferring ownership. Use the existing
project name and Compose options throughout.

```sh
docker compose config --quiet
docker compose --profile setup pull
docker compose up -d --wait db
docker compose run --rm bootstrap
docker compose up -d --wait --wait-timeout 150
docker compose exec -T portfolio node scripts/readiness.mjs
```

Bootstrap creates or updates the two roles, revokes schema creation from PUBLIC,
and transfers only the known application tables. Run it again when rotating
database credentials. Only the bootstrap process needs all three passwords.
The migration service runs versioned SQL under an advisory lock, checks the
resulting schema and grants application permissions. The web service waits for
that job to succeed. Future updates use `docker compose pull` and
`docker compose up -d --wait --wait-timeout 150`. Include dependencies when
updating the website. Update the optional host bridge separately before using its
deployment button.

Existing admin and page cookies need a fresh sign-in. Review the Wall publishing
setting after upgrade. New installations and installations using the old default
suffix start with instant publishing disabled. Existing custom configurations
remain intact. Verify `/api/ready` returns 204 and check a protected page, the
admin dashboard and the permission map. Stop rollout on a migration error and
inspect `docker compose logs migrate`. If a rollback needs the earlier schema,
restore the matched database backup and previous deployment files together.
Keep the existing database volume.

## Local development

Use a disposable development database. The optional `docker-compose.dev.yml.example`
exposes only PostgreSQL on local port 5433. It uses `POSTGRES_PASSWORD` from
`.env` and starts with `docker compose -f docker-compose.dev.yml.example up -d --wait`.
An existing local PostgreSQL installation also works.

For the setup steps provide `DB_HOST`, `DB_PORT`, `DB_NAME`, `POSTGRES_USER`,
`POSTGRES_PASSWORD`, `MIGRATION_PASSWORD` and `APP_DB_PASSWORD` in an ignored
`.env.setup.local` file. The example uses `127.0.0.1`, `5433` and `portfolio`
for both the database name and administrator. Run these commands from the
repository root with Node.js 22.

```sh
npm ci
node --env-file=.env.setup.local scripts/bootstrap-db.mjs
node --env-file=.env.setup.local scripts/migrate.mjs
```

For the app, put the matching `DB_HOST`, `DB_PORT` and `DB_NAME` in `.env.local`.
Set `DB_USER=portfolio_app` and set `DB_PASSWORD` to the value provisioned as
`APP_DB_PASSWORD`. Supply both login passwords and signing keys. Keep administrator
and migration credentials out of the web environment. Run `npm run dev` after setup.
Repeat the migration command after pulling new migrations.

## Verification

`npm run typecheck` generates the Next.js types first. `npm run lint` and
`npm test` check the application. Pull requests additionally provision disposable
PostgreSQL, run migrations twice, verify role permissions and the version trigger,
and build and start the standalone app. The Docker smoke test in the bridge guide
is a separate opt-in deployment check.
