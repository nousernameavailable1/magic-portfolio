# Database setup and releases

Managed pages check the current PostgreSQL route policy. If the check fails, those pages and `/api/ready` return HTTP 503. The web process never provisions its own schema. For a VM, skip to [deployment layouts](#deployment-layouts).

## Local development

Use Node.js 22 and a dedicated development database. Run commands from the repository root. Install dependencies once with `npm ci`. Keep actual credentials out of Git.

### 1. Prepare setup credentials

Create the ignored `.env.setup.local` first. The example below matches the optional local database container. For an existing local PostgreSQL 16 installation, supply its host, port, dedicated database and an administrator with the privileges to provision roles and transfer ownership.

```dotenv
DB_HOST=127.0.0.1
DB_PORT=5433
DB_NAME=portfolio
POSTGRES_USER=portfolio
POSTGRES_PASSWORD=<development-database-admin-password>
MIGRATION_PASSWORD=<development-migrator-password>
APP_DB_PASSWORD=<development-app-password>
```

Replace every placeholder. Generate each new secret independently, for example with `openssl rand -hex 32`. See [credential requirements](#credential-requirements). Do not put privileged values in a root `.env` or export them into the shell running the website. [Next.js loads root environment files](https://nextjs.org/docs/app/guides/environment-variables#environment-variable-load-order). Keep deployment files in a separate directory.

### 2. Provision the database

Skip the following command if you already have PostgreSQL. The [development example](../docker-compose.dev.yml.example) runs only PostgreSQL on loopback port 5433 with a persistent volume. Pass the setup file [explicitly to Compose](https://docs.docker.com/compose/how-tos/environment-variables/variable-interpolation/).

```sh
docker compose --env-file .env.setup.local -f docker-compose.dev.yml.example up -d --wait
```

Wait for database health. If the volume already exists, use its current administrator password. Run the following for either database option, stopping on any error.

```sh
node --env-file=.env.setup.local scripts/bootstrap-db.mjs
node --env-file=.env.setup.local scripts/migrate.mjs
```

Run bootstrap on first setup, when provisioning roles on an older installation or when changing the application or migration role passwords. Repeat the migration command after pulling new migrations.

### 3. Start the website

Create an ignored `.env.local`. Match the host, port and database above. Copy the actual `APP_DB_PASSWORD` value into `DB_PASSWORD`. Generate separate values for the other four placeholders.

```dotenv
DB_HOST=127.0.0.1
DB_PORT=5433
DB_NAME=portfolio
DB_USER=portfolio_app
DB_PASSWORD=<development-app-password>
PAGE_ACCESS_PASSWORD=<visitor-password>
PAGE_SESSION_SECRET=<visitor-signing-key>
ADMIN_PASSWORD=<admin-password>
ADMIN_SESSION_SECRET=<admin-signing-key>
```

Run `npm run dev`. Check `/api/ready` on the local server for HTTP 204, then open `/` and `/admin`. If readiness returns 503, check database connectivity, the application role and migration output before changing route permissions. For admin sign-in use the username defined by [ADMIN_USERNAME](../src/lib/admin-auth.ts) and your local `ADMIN_PASSWORD`. The [architecture guide](architecture.md) describes the three kinds of session.

## Deployment layouts

Use a dedicated PostgreSQL 16 database and a deployment directory containing `docker-compose.yml`, `Caddyfile` and a private `.env`. On a fresh VM copy the appropriate example, [Caddyfile.example](../Caddyfile.example) and [.env.example](../.env.example). Customize the hostname and replace placeholders. On an existing VM, **back up before editing**. Merge changes into the existing files and keep the actual project name, volumes, database administrator password and proxy settings.

| Setting or prerequisite | Standard site | Separate bridge | Unified stack |
|---|---|---|---|
| Compose source | [Standard](../docker-compose.yml.example) | Standard with optional network and environment blocks plus [bridge file](../deploy/host-agent/compose.yml) | [Unified](../docker-compose.unified.yml.example), project `portfolio-site` |
| Database and login settings | Required | Required | Required |
| `HOST_AGENT_URL` and `HOST_AGENT_TOKEN` | Leave disabled | Enable both on the website and share the token with the bridge | Website URL already set. Token required even if the bridge profile is inactive |
| `HOST_COMPOSE_DIRECTORY` and `HOST_COMPOSE_PROJECT_NAME` | Unused | Absolute deployment directory and existing site project | Absolute directory and matching `portfolio-site` project |
| Control resources | None | [Start the separate bridge](../deploy/host-agent/README.md#one-time-setup) to create the network before attaching the site | [Prepare or reuse the external network and volumes](host-unified.md#prerequisites) first |
| `GITHUB_REPOSITORY` | Example omits the variable, so the dashboard uses the [built-in repository](../src/lib/site-status.ts) | Same as standard | Passed through to the app. Set to `owner/repository` if overriding the default |
| [Fakemail](fakemail.md) | Optional | Optional | Optional |

For a **new site without host controls**, choose standard. For a split deployment, prepare credentials here and complete the bridge prerequisites before starting the connected site. For an existing split installation moving to one file, follow [the migration sequence](host-unified.md#move-an-existing-bridge) instead of replacing both configurations at once.

## Credential requirements

| Name in deployment `.env` | Consumer and purpose |
|---|---|
| `POSTGRES_PASSWORD` | Existing `portfolio` database administrator, used by PostgreSQL and bootstrap |
| `MIGRATION_PASSWORD` | `portfolio_migrator` owns schema objects and runs migrations |
| `APP_DB_PASSWORD` | `portfolio_app` connects from the website through `DB_PASSWORD` |
| `PAGE_ACCESS_PASSWORD`, `ADMIN_PASSWORD` | Distinct visitor and administrator passwords, each at least 12 characters |
| `PAGE_SESSION_SECRET`, `ADMIN_SESSION_SECRET` | Independent signing keys, each at least 32 characters |
| `HOST_AGENT_TOKEN` when enabled | Same 64 lowercase hexadecimal characters on the bridge and site. Generate with `openssl rand -hex 32` |
| `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ZONE_ID`, `FAKEMAIL_FORWARD_TO`, `FAKEMAIL_CLEANUP_SECRET` | Leave all four empty when disabled. Setting a token, zone or destination requires the complete set, including an independent cleanup secret of at least 32 characters. See [domain and provider settings](fakemail.md) |

[Bootstrap](../scripts/bootstrap-db.mjs) requires three distinct database passwords of at least 16 characters. It rejects placeholder prefixes. [Production startup](../src/lib/environment.ts) rejects missing values, common placeholders, reuse among checked credentials and low character diversity in long secrets. Use unique random values. Obtain the API token from Cloudflare. Keep privileged database values out of the website container. See [security maintenance](security.md) for rotation and session behavior.

## Release procedure

Use this procedure for a fresh installation or a website release. A [bridge move without a website upgrade](host-unified.md) and a [Fakemail settings change](fakemail.md#server-configuration-and-deployment) have their own instructions.

### Prepare and compare images

1. Wait for **Build and Push Docker Images** to publish the intended commit. On an existing installation, identify the running revision and save the previous image references. Back up the database and deployment files securely, including `.env`, Caddy settings and Compose options. Plan a maintenance window for ownership transfers or schema changes. Before an upgrade, stop if you cannot recover the previous state.
2. In the deployment directory use the existing project, `-f` and `--env-file` options on **every** Compose invocation. The examples assume the defaults, an account allowed to use Docker, Bash and `jq`. Leave `COMPOSE_PROFILES` unset in both the shell and deployment file. Keep bridge updates separate.
3. Set the image of **each** of `bootstrap`, `migrate` and `portfolio` to the same website image tagged with the full commit SHA in the deployed Compose file. Leave the bridge image separate. Replace `FULL_COMMIT_SHA` below. This [Compose configuration check](https://docs.docker.com/reference/cli/docker/compose/config/) compares the resolved image for each service without printing the resolved environment. Avoid logging the full configuration.

```bash
set -o pipefail
RELEASE=FULL_COMMIT_SHA
IMAGE="ghcr.io/nousernameavailable1/magic-portfolio:$RELEASE"
docker compose --profile setup config --quiet &&
docker compose --profile setup config --format json |
  jq -e --arg image "$IMAGE" '
    [.services.bootstrap.image, .services.migrate.image, .services.portfolio.image]
    | all(. == $image)'
```

Proceed only on success with `true`. Stop on missing services, unexpected tags or a failed pull. For private images, authenticate Docker on the VM first. Pull the selected release and check other image changes before starting the stack.

```sh
docker compose --profile setup pull
```

A commit tag stays pinned during future pulls, including the admin button. If you deliberately track `latest`, keep all three references aligned and verify the actual running revision. Use a commit pin for a reproducible website upgrade or rollback. The database, worker and proxy have their own tags. Review changes to those images separately.

### Provision and start

For an existing deployment, pause writes and stop the old site and any running cleanup worker before changing ownership or applying migrations. Take a final consistent backup. Keep PostgreSQL storage intact. Start the database and wait for it to become healthy.

```sh
docker compose up -d --wait --wait-timeout 150 db
```

For a new database, a legacy upgrade lacking the two roles or a role password rotation, run the next command once. Skip it for routine releases. Bootstrap revokes public schema creation and transfers known application tables. Only bootstrap needs all three database passwords.

```sh
docker compose run --rm bootstrap
```

Stop on errors. Start the normal services with dependencies. The website waits for `migrate` to finish successfully. The `setup` and `host` profiles stay inactive. On a fresh unified VM, start the bridge separately as described in [unified setup](host-unified.md#fresh-vm).

```sh
docker compose up -d --wait --wait-timeout 150 &&
docker compose exec -T portfolio node scripts/readiness.mjs
```

### Verify and recover

- Inspect `docker compose ps -a` and `docker compose logs --tail=60 migrate portfolio`. Migration must exit successfully. The readiness script must exit zero, which requires HTTP 204 from `/api/ready` and a working policy read. Stop on a failed migration, timeout or HTTP 503.
- Inspect the website revision with `docker inspect magic-portfolio --format '{{ index .Config.Labels "org.opencontainers.image.revision" }}'` and compare it to the requested SHA. The examples use that container name. `docker compose exec -T portfolio id` should show the image's non-root user (UID 1000).
- Check the public hostname and TLS, an optimized image, an OG image, a locked page, admin sign-in and the site map. After upgrading legacy sessions, sign in again. Review Wall publishing. Migration 021 disables instant publishing for the old default suffix and preserves custom settings. Confirm any configured cleanup worker and bridge.
- **Failure with a compatible database** — keep traffic paused, restore the previous deployment files and known-good image pins, repeat the image checks and restart with dependencies. Recheck readiness before admitting traffic.
- **Incompatible schema, ownership changes or uncertain database state** — keep writers stopped. Restore the matching database backup, roles, credentials and previous deployment files together using the tested recovery procedure for that installation. Verify the restored release before resuming traffic. Never use `down --volumes` as a rollback.

## Writing a migration

1. Inspect [migrations](../migrations/) and add the next unused three-digit prefix, for example `NNN_add_example.sql` with digits in place of `NNN`. Use lowercase letters, digits and underscores after the first underscore. The [migrator](../scripts/migrate.mjs) sorts filenames and records the stem in `schema_migrations`. Editing an applied file will not replay it.
2. Keep the SQL compatible with the migrator's transaction and advisory lock. Plan for both empty and populated databases. Review any data backfill, role ownership and rollback requirements.
3. Update [expected tables and columns](../scripts/schema.mjs) and review the migrator's grants, explicit sequence list, indexes and trigger checks. The application has read-only access to the ledger and policy version. New tables in the schema list otherwise receive app read/write grants by default.
4. On a disposable fixture, provision roles, run migrations twice and check schema and permissions with [check-database.mjs](../scripts/check-database.mjs) as the app role. The check attempts writes and expects fresh defaults. Use the [CI workflow](../.github/workflows/validate.yml) as the reference. Also exercise an upgrade fixture for changed data. Verify standalone readiness before calling the release healthy.
