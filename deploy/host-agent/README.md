# Docker host bridge setup

For a single Compose file on the VM, use the [unified deployment and migration guide](../../docs/host-unified.md).
The instructions below retain the separately managed, two-file option.

The **Host** admin page provides read-only container logs and one **Pull latest &
deploy** button. `/host` redirects to `/admin/host`. The bridge runs as a small Docker
container in its own Compose project. GitHub Actions builds and publishes its image.
The VM only pulls it. No systemd service, SSH keys shared with GitHub, remote deployment
connection, local build, or host Python installation is required.

The site backend calls the bridge over a private Docker network using a shared
secret. The bridge has no published ports and accepts only authenticated health/log
reads and the fixed update operation. The browser never receives the secret, Docker
socket, shell, or arbitrary command access. Only the bridge mounts Docker's socket.
That mount grants Docker management privileges even though it is marked read-only.
Access depends on the private network, secret and fixed API.

## One-time setup

These instructions target a Linux VM with Docker Engine and Docker Compose already
installed, using the standard `/var/run/docker.sock`. The bridge image includes
Python and the Docker CLI/Compose plugin. Commands below assume the existing site
lives at `/opt/magic-portfolio`. Substitute its real absolute path. Keep the existing
Compose project name to preserve the site's containers, networks and named volumes.

### 1. Download the bridge Compose file and configure the secret

For a new site, first prepare the [standard deployment files](../../docs/database.md#deployment-layouts) in the deployment directory and choose a stable site project name. Pass it consistently with `--project-name` on site commands. For an existing site, back up `docker-compose.yml`, `.env` and `Caddyfile`. Download the separate bridge definition alongside them. Keep the bridge project name `portfolio-host`.

```sh
cd /opt/magic-portfolio
sudo mkdir -p deploy/host-agent
sudo curl -fsSL \
  https://raw.githubusercontent.com/nousernameavailable1/magic-portfolio/main/deploy/host-agent/compose.yml \
  -o deploy/host-agent/compose.yml
```

Alternatively copy that single file from your checkout. The VM does not need the
bridge's Dockerfile, Python files, or a Git checkout.

For an existing site, check the running site's project name with the inspection command below. Skip inspection on a fresh VM. Generate a new secret in either case.

```sh
cd /opt/magic-portfolio
sudo docker inspect magic-portfolio --format '{{ index .Config.Labels "com.docker.compose.project" }}'
openssl rand -hex 32
```

Add these values to the deployment `.env`, preserving its existing settings. Substitute the generated secret, absolute directory and site project.

```ini
HOST_AGENT_TOKEN=paste-the-64-character-generated-secret
HOST_COMPOSE_DIRECTORY=/opt/magic-portfolio
HOST_COMPOSE_PROJECT_NAME=paste-the-site-project-name
```

The site and bridge use this same token. Do not prefix it with `NEXT_PUBLIC_` or
commit `.env`. The site project must not be named `portfolio-host`, which is reserved
for the separate bridge. The bridge intentionally refuses to update its own project.

### 2. Connect the site to the private bridge network

Prepare these additions to the site's `docker-compose.yml`. The [standard example](../../docker-compose.yml.example) includes them as comments. Keep the original site configuration available for rollback. Wait until the bridge creates the external network in step 3 before starting or recreating the connected website.

```yaml
services:
  portfolio:
    environment:
      # Keep all existing environment entries.
      HOST_AGENT_URL: http://host-bridge:8080
      HOST_AGENT_TOKEN: ${HOST_AGENT_TOKEN}
    networks:
      - default
      - host_control

networks:
  host_control:
    external: true
    name: portfolio-host-control
```

Keep the `default` network so the site can still communicate with PostgreSQL and
Caddy. If the site already uses custom networks, retain those too. Do not attach
other application services to `host_control`. Do not add the bridge service to this
file. A separate Compose project keeps it alive during site replacement.
There is no socket or deployment-directory mount to add to the site container.

### 3. Start the bridge, then deploy the updated site once

Prepare [database and login credentials](../../docs/database.md#credential-requirements) now. If the current website needs a schema upgrade, complete it before changing the layout, while the site still uses its existing networks. A fresh site starts after the bridge is ready.

Wait for the GitHub workflow's **Publish bridge (AMD64 + ARM64)** job to finish on `main`.
It publishes `ghcr.io/nousernameavailable1/magic-portfolio-host-bridge:latest` and
a commit-SHA tag for Linux AMD64 and ARM64. Each architecture builds on a native
GitHub runner without QEMU. A publish job combines the resulting images. The workflow uses its built-in
`GITHUB_TOKEN`. Keep VM credentials and the bridge token on the VM.

For a private GHCR bridge package, authenticate Docker **on the VM** with a registry credential that can read the package. Skip this login for a public bridge image.

```sh
sudo docker login ghcr.io
```

From the deployment directory, pull the bridge image and wait for the bridge to become healthy. The separate Compose project creates the control network and retains bridge state across restarts.

```sh
sudo docker compose --env-file .env -f deploy/host-agent/compose.yml pull &&
sudo docker compose --env-file .env -f deploy/host-agent/compose.yml up -d --wait --wait-timeout 150 &&
sudo docker compose --env-file .env -f deploy/host-agent/compose.yml ps &&
sudo docker network inspect portfolio-host-control --format '{{.Internal}}'
```

Stop if the commands fail, the bridge is unhealthy or the network inspection does not return `true`. Keep the website disconnected until these checks pass.

If the **website** image is private, also log in **inside the running bridge** with a credential that can pull that image.

```sh
sudo docker compose --env-file .env -f deploy/host-agent/compose.yml exec host-bridge docker login ghcr.io
```

The bridge does not inherit the VM's Docker login. Its credentials stay in a dedicated volume outside the website container. Its normal network allows registry access. The shared control network is internal and no bridge ports are published.

Apply the network additions from step 2 once the bridge is healthy. For a fresh website or a new release, complete the [release procedure](../../docs/database.md#release-procedure). If the running site already has the correct schema and image, apply only the website configuration change. Keep the existing project name, file and environment flags. The following assumes the existing project name has been substituted and the database is healthy. Use the same pinned website image already present on the VM.

```sh
sudo docker compose --project-name YOUR_EXISTING_SITE_PROJECT up -d --no-deps --pull never --wait --wait-timeout 150 portfolio &&
sudo docker compose --project-name YOUR_EXISTING_SITE_PROJECT exec -T portfolio node scripts/readiness.mjs
```

Check for HTTP 204 and confirm `/admin/host` displays logs and enables the button. If a configuration-only change fails, restore the previous site configuration and reapply it before disconnecting the bridge. For a failed release, follow [release recovery](../../docs/database.md#verify-and-recover).

## Behavior and deployment files

- The button runs `docker compose pull`, then `docker compose up -d --wait --wait-timeout 150` against the
  configured site's `docker-compose.yml` and `.env`. The bridge clears `COMPOSE_PROFILES` before it runs Compose. The update covers unprofiled services, including the database, proxy, migration job and cleanup worker. The `setup` bootstrap and unified `host` bridge are excluded. A split bridge runs in its own project.
- A failed pull prevents `up`. Overlapping requests are rejected. Each command has
  a 15-minute timeout. The site can disconnect briefly. The page polls and reconnects.
- Job status survives site replacement and bridge restarts in a Docker volume.
  A bridge restart marks an unfinished job as interrupted. It does not retry it.
  Success requires Compose readiness and a separate `node scripts/readiness.mjs`
  check in the `portfolio` service. The check expects HTTP 204 from `/api/ready`.
  It checks the application and its database policy read. Monitor public DNS and TLS separately.
- While visible, the dashboard checks status and logs every 30 seconds. During an
  update, the browser requests `/api/admin/host` every five seconds. Between full reads,
  the `X-Host-View: progress` header selects the bridge's `/progress` path without running Compose. The bridge reuses log snapshots for up to 15 seconds.
  Container log polls read the last 200 lines per service, capped at 128 KiB. The
  browser appends only unseen records and retains up to 2,000 lines / 512 Ki characters of
  text in the current page session. Deduplication keys are limited to 2 MiB and 20,000 entries.
  Search, service filtering, wrapping and follow-latest controls affect the preview.
- Deployment output is the transcript of updates started by this console, separate
  from service logs. It retains a 128 KiB tail across pull, startup and readiness phases,
  including command headings and exit codes. Live progress is persisted. Updates
  run manually on the VM do not produce a deployment transcript here.
- The deployment directory is mounted read-only into the bridge at **the same absolute
  path as on the VM**. This preserves host bind mounts such as `./Caddyfile`. Keep
  referenced env/config files in that directory, or add matching read-only mounts
  for any external files. Consolidate any Compose overrides into `docker-compose.yml`
  first. This bridge deliberately does not accept selectable Compose files.
- Keep deployment files administrator-controlled and do not mount them into the site.
  Updating the site does not update the VM's Compose file, Caddyfile, `.env`, or the
  separately managed bridge. Pull and recreate the bridge separately for bridge-code
  updates, as described below. The button deploys prebuilt site-stack images only.
- The button pulls the tags configured on the VM. A pinned SHA stays pinned. For `latest`, wait for both image publish jobs. There is no automatic rollback. Follow the [release procedure](../../docs/database.md#release-procedure) for pin changes, new configuration or a schema upgrade.

The Docker-only installation uses the official [Docker CLI image](https://github.com/docker-library/docs/blob/master/docker/README.md),
[Compose networking](https://docs.docker.com/compose/how-tos/networking/) and matching
[host bind-mount paths](https://docs.docker.com/engine/storage/bind-mounts/).

## Migrating from the earlier systemd installation

Skip this section if you never installed the old agent.

1. Complete steps 1–2 above. Remove `HOST_AGENT_SOCKET` and the
   `/run/portfolio-host` bind mount from the site's Compose service.
2. Stop the old agent only after any update finishes. Use
   `sudo systemctl disable --now portfolio-host`.
3. Start the bridge and recreate the site using step 3. The old job history stays with the earlier installation.
   The new bridge starts with fresh state.
4. Once the Docker bridge works, the old `/etc/systemd/system/portfolio-host.service`,
   `/etc/portfolio-host.env`, and `/opt/portfolio-host/agent.py` installation files can
   be removed. Run `sudo systemctl daemon-reload` after removing the unit.

## Migrating an existing locally built bridge

Keep your `.env`, site Compose configuration, bridge project name, networks and volumes.
After the first bridge image has been published, replace only
`deploy/host-agent/compose.yml` using the download command in step 1. Then run the
bridge `pull` and `up -d` commands below. Do this when no site update is in progress.
The same named volumes retain job history and registry credentials. No `down` or
volume removal is needed. The old Dockerfile and Python files can remain. The VM uses the published image.

## Maintenance and troubleshooting

Run these from the deployment directory.

```sh
# Bridge health and logs
sudo docker compose --env-file .env -f deploy/host-agent/compose.yml ps
sudo docker compose --env-file .env -f deploy/host-agent/compose.yml logs --tail 100 host-bridge

# Update the bridge after publication. Wait for any deployment to finish first
sudo docker compose --env-file .env -f deploy/host-agent/compose.yml pull &&
sudo docker compose --env-file .env -f deploy/host-agent/compose.yml up -d --wait --wait-timeout 150
```

- **Unavailable.** Check bridge health, the shared token, site network attachment,
  deployment path and project name. Startup rejects missing files or an invalid token.
- **Bridge image pull denied.** Authenticate with `sudo docker login ghcr.io` on the VM. If the tag is missing, wait for the workflow to publish it.
- **Site image pull denied from the button.** Use the bridge's `docker login` command
  above. A login on the host alone does not configure the bridge.
- **Docker permission/API errors.** This setup assumes standard rootful Docker.
  Rootless Docker or user namespace remapping needs corresponding socket permissions
  and mount changes. Update the bridge CLI image if the Engine requires a newer API.
- **Up failed/timed out.** Inspect the VM before retrying. A partial update is possible.
- **No container logs.** Confirm the services' logging driver supports Compose logs.
- **Rotate the token.** Update `.env`, recreate the bridge using the command above,
  then recreate the site so both use the same new value.
- **Remove the feature.** Remove the site's bridge environment entries and network
  attachment, recreate the site, then run
  `sudo docker compose --env-file .env -f deploy/host-agent/compose.yml down`.
  Remove the unused external network declaration from the site's file. Do not add
  `--volumes` unless you intend to erase bridge history and registry credentials.

## Verification

These local checks run without a Docker daemon.

```sh
python -B -m unittest discover -s deploy/host-agent -p 'test_*.py'
node --test scripts/test-host-api.mjs scripts/test-host-bridge.mjs
```

For an opt-in integration check on an approved Docker host, run the isolated test.

```sh
python -B scripts/test-host-docker.py
```

It builds the bridge image and uses uniquely named disposable resources to verify
private HTTP authentication, input rejection, real image pulls, container replacement,
log reads, persisted status, and failure handling. It removes its test containers,
networks and volumes afterward. The UUID-scoped image is removed and build cache may remain. It never
targets the site's deployment project. On Docker Desktop, the test substitutes a
fixture volume for the Linux deployment bind mount, so VM-specific file paths and
permissions still need the checks below.

On the VM, confirm unauthenticated site API access returns 401, logs load when signed
in, one button click runs pull, up and readiness, overlapping updates are blocked, and the page
reconnects after site container replacement. The bridge must remain running throughout.
