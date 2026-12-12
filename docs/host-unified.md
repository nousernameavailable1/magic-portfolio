# Site and host bridge in one Compose project

The [unified example](../docker-compose.unified.yml.example) runs the site as `portfolio-site` and places `host-bridge` in the `host` profile. Choose the [standard site](database.md#deployment-layouts) if you do not want a bridge.

## Prerequisites

- Use Linux Docker Engine and Compose with the standard socket. Read the [bridge trust boundary](../deploy/host-agent/README.md) before enabling it. Do not publish bridge ports. This page assumes the deployment directory `/home/ubuntu/portfolio-site`, a privileged Docker account and the default `docker-compose.yml` and `.env` there. Substitute your actual absolute path consistently. Preserve project and file flags.
- The website always gets `HOST_AGENT_URL` in this layout. Even with the bridge stopped, it needs the shared token and the external control network. Configure [database and login credentials](database.md#credential-requirements) and add the following settings. Reuse the existing bridge token when moving. For a new installation generate a separate token with `openssl rand -hex 32`.

```dotenv
HOST_AGENT_TOKEN=<64-lowercase-hex-characters>
HOST_COMPOSE_DIRECTORY=/home/ubuntu/portfolio-site
HOST_COMPOSE_PROJECT_NAME=portfolio-site
```

- Required external resources are the internal network `portfolio-host-control` and volumes `portfolio-host_bridge_state` and `portfolio-host_registry_auth`. For a move, confirm that these are the **actual** resources of the old bridge. If names differ, map the external names in the deployed file to the existing resources. New empty volumes do not contain the old history or registry credentials.
- Leave `COMPOSE_PROFILES` unset in the deployment environment. Keep `profiles: [host]`, the empty bridge `COMPOSE_PROFILES` and the absence of a site dependency on the bridge. The bridge clears profiles for its own Compose operations so it can finish an update while replacing the site. [Explicitly targeting a profiled service](https://docs.docker.com/compose/how-tos/profiles/) starts it independently.

## Fresh VM

On a genuinely new installation with no state to restore, create the three external resources first. Stop on unexpected existing names and inspect them before proceeding.

```sh
docker network create --internal portfolio-host-control
docker volume create portfolio-host_bridge_state
docker volume create portfolio-host_registry_auth
```

Prepare the deployment files and secrets, complete the [website release procedure](database.md#release-procedure) and then [start and check the bridge](#start-and-check-the-bridge). Authenticate on the VM before pulling private images. For an existing installation on a replacement VM, restore the relevant data and access credentials first. Pulling images cannot recover them.

## Move an existing bridge

This procedure only changes the Compose layout. If a schema or role upgrade is pending, complete the [website release](database.md#release-procedure) in the existing layout and verify it first. Update an old bridge to a profile-aware release before the move. Keep the verified website and bridge image pins unchanged during the move.

1. Wait for any admin deployment to finish. Identify the site project with `docker inspect magic-portfolio --format '{{ index .Config.Labels "com.docker.compose.project" }}'`. Confirm `portfolio-site` and check the database and Caddy volume names. Identify the running bridge, inspect its mounts and network, and record the old working directory, project, Compose file and env flags. Back up the database, deployment files and bridge state. Stop if resource names or project identity are uncertain.
2. From the deployment directory choose **one** source command below. These shell functions keep the same arguments for inspection, stop, recovery and cleanup. Adapt them to match the recorded invocation. Keep both old files available.

**Legacy file at the deployment root**

```sh
old_bridge() {
  docker compose --project-name portfolio-host -f docker-compose.host.yml "$@"
}
```

**Separate bridge under deploy/host-agent**

```sh
old_bridge() {
  docker compose --project-name portfolio-host --env-file .env -f deploy/host-agent/compose.yml "$@"
}
```

3. Run `old_bridge ps host-bridge` and confirm the intended container. Merge the unified layout into the site file, keeping verified service options, existing credentials, image pins and volumes. Validate and pull before stopping the old bridge.

```sh
docker compose --project-name portfolio-site --profile host config --quiet &&
docker compose --project-name portfolio-site pull host-bridge
```

4. Only after both commands succeed, run `old_bridge stop host-bridge`. Confirm it stopped with `old_bridge ps -a host-bridge`. Never run two bridges against one state volume. Leave the site running.

## Start and check the bridge

From the deployment directory, target only the bridge. On a fresh installation pull it first with `docker compose --project-name portfolio-site pull host-bridge`.

```sh
docker compose --project-name portfolio-site up -d --wait --wait-timeout 150 host-bridge &&
docker compose --project-name portfolio-site exec -T portfolio node scripts/readiness.mjs
```

Confirm the bridge is healthy, readiness returns HTTP 204 and `/admin/host` displays logs. For a move, verify earlier job history, registry volume and database and Caddy mounts. For a private website image on a fresh VM, authenticate inside the bridge with `docker compose --project-name portfolio-site exec host-bridge docker login ghcr.io`. Its registry credentials are separate from the VM's login.

**If the move fails**, inspect logs and confirm no update is active. Stop the new bridge with `docker compose --project-name portfolio-site stop host-bridge` and verify it is stopped. Restore the saved site configuration and run `old_bridge start host-bridge`. Recheck readiness and logs. Retain the old files and container until verification succeeds.

**After verification**, the stopped old bridge container can be retired with `old_bridge rm host-bridge`. Archive its Compose file alongside the backup. Never use `down --volumes` on the old project. The new layout still uses its network and volumes.

## Subsequent updates

The admin button updates the unprofiled services using the configured tags. See [bridge behavior](../deploy/host-agent/README.md#behavior-and-deployment-files). For a website release requiring new pins, credentials or migrations use the [release procedure](database.md#release-procedure). To update the bridge separately while idle, select its published tag, pull it and repeat [start and check](#start-and-check-the-bridge). To start an already provisioned stack including the bridge, use `docker compose --project-name portfolio-site --profile host up -d --wait --wait-timeout 150`. The restart policy covers existing containers after a reboot.

## Verification

On an approved Docker host, the opt-in `python -B scripts/test-host-docker.py --unified` test runs a disposable single-project
stack. It deliberately sets `COMPOSE_PROFILES=host` in both the deployment `.env` and
the bridge's parent environment, then confirms updates exclude the profiled bridge
and an invalid-image canary, replace only the workload, and preserve bridge state.
