# Security maintenance

The image workflow blocks builds when the complete npm dependency tree has a
high or critical advisory. Dependabot checks npm, Actions and both Docker base
images weekly. Updates still require review; an audit is not proof of safety.

Sass's optional native watcher pulls in `picomatch`, which has no patched release
for [GHSA-fc5q-39xc-vjpf](https://github.com/advisories/GHSA-fc5q-39xc-vjpf)
as of November 18, 2026. The Sass-scoped npm override replaces that optional
module with an empty package. Next.js handles stylesheet watching in this app.
Use `--poll` with the standalone Sass CLI if running it in watch mode.
For staged-file checks, run `npm run lint:staged` to use Biome directly.

Admin and page-password logins allow 10 requests per address and 100 across all
addresses per endpoint in 15 minutes, returning HTTP 429 with Retry-After.
Limits apply before parsing credentials and include successful attempts.
Production uses atomic PostgreSQL counters shared across replicas and restarts,
with a bounded in-memory limiter to reject bursts before database work. Counter
keys are HMACs. Expired counters are pruned in batches during traffic. Development
and temporary database outages use local limits. Keep port 3000 private behind
Caddy. The login limiter uses the last X-Forwarded-For entry, appended by the
trusted reverse proxy, rather than a spoofable leading entry. With a CDN in front
of Caddy, configure Caddy's trusted proxies explicitly before relying on distinct
visitor addresses; otherwise CDN peers can share a bucket.

The website image runs as the Node image's non-root user. Its Next.js cache is
writable; application source and public files are owned by root. Existing bind
mounts or a Compose `user:` override can change these permissions.

The optional host bridge intentionally has Docker management privileges. Its
read-only Docker socket mount does not restrict Docker API calls. Its fixed,
authenticated API and private network remain the trust boundary. Do not publish
bridge ports or mount the socket/deployment files into the website. Removing
this privilege requires disabling the bridge and using SSH for deployments.
The website's bridge token is readable after a website RCE; keep registry
credentials out of the website and rotate secrets after any suspected compromise.

Deploy a verified commit-tagged website image after the GitHub image workflow
finishes. Updating source or dependencies alone does not patch a running VM.
Preserve the current Compose project name, `.env`, Caddy configuration and volumes;
never use `down --volumes` during an update. No Docker/VM validation was performed
locally for this change; native AMD64/ARM64 image builds run in GitHub Actions.

## Authentication and retention

Public permissions are versioned and refreshed from PostgreSQL. Sign-out revokes
the individual admin session. Authentication and administrative mutations write
structured `portfolio.audit` events with action, time and HTTP status. Permission
changes also record the managed path and settings. The example Compose services
rotate three 5 MB log files per service. Restrict access to deployment logs.

A visit is counted once per visitor cookie per 30-minute interval. Navigation can
start a new interval. Admin traffic is excluded. The app removes visits and
inactive visitors older than 90 days in bounded hourly batches when traffic arrives.
The compatibility endpoint `/api/check-auth` remains available for external clients
and returns a private, uncached response.

## OCI website update

Complete the [database upgrade](database.md) before applying a new release to an
older installation. Pin all three website image references to the same release.

Wait for **Build and Push Docker Images** to finish successfully for the security
commit. On the VM, use the existing deployment directory (the unified guide uses
`/home/ubuntu/portfolio-site`) and existing Compose project. Set `RELEASE` to the
full commit SHA shown by GitHub, then run:

```sh
cd /home/ubuntu/portfolio-site
RELEASE=FULL_COMMIT_SHA
IMAGE="ghcr.io/nousernameavailable1/magic-portfolio:$RELEASE"
sudo cp -p docker-compose.yml "docker-compose.yml.before-security-$(date +%Y%m%d%H%M%S)" &&
sudo sed -i -E "s|ghcr.io/nousernameavailable1/magic-portfolio:[a-zA-Z0-9_.-]+|$IMAGE|g" docker-compose.yml &&
sudo docker compose config --quiet &&
sudo docker compose config --images | grep -Fx "$IMAGE" &&
sudo docker compose pull portfolio migrate &&
sudo docker compose up -d --wait --wait-timeout 150 portfolio
sudo docker compose ps portfolio
sudo docker compose logs --tail=60 portfolio
sudo docker exec magic-portfolio id
sudo docker inspect magic-portfolio --format '{{ index .Config.Labels "org.opencontainers.image.revision" }}'
curl -fsS -o /dev/null -w '%{http_code}\n' https://talal.kadli.org/
```

The image match targets the website's tagged image only, not the host bridge.
The configuration check stops the update if the expected image is absent (for
example, if the VM uses a digest or a different registry). Retain any explicit
`--project-name`/`-f` flags your installation normally needs on every Compose call.
The container should run as UID 1000 and report the requested commit SHA.
Also check an optimized image, OG image and admin login in the browser.

Pinning the image means future admin-button updates retain this release until you
change the image tag again. To roll back, restore the timestamped Compose backup
and recreate only `portfolio`; rolling back this security release restores known
dependency vulnerabilities. No bridge or database update is needed for this patch.
