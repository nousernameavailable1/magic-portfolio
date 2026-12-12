# Fakemail with iCloud personal mail

Personal addresses at `kadli.org` receive mail through iCloud. Disposable addresses at
`temp.kadli.org` receive mail through Cloudflare Email Routing, which forwards each
active alias to a verified inbox. The site creates exact-address forwarding rules and
removes them on deletion or expiry. No iCloud credentials are needed by the site.

## Cloudflare dashboard

1. Select the `kadli.org` zone in Cloudflare, then **Compute > Email Service > Email Routing**.
   In **Settings**, find **Subdomains** and add `temp.kadli.org`. If the form already
   supplies the parent domain, enter `temp`.
2. Allow Cloudflare to add the MX and authentication records it supplies for the
   subdomain. Use the exact record values and priorities shown by Cloudflare.
   Keep the root iCloud MX, SPF, Apple verification TXT, and DKIM records intact.
   Do not accept a root-domain setup/repair flow that replaces the iCloud MX records.
   If the dashboard only offers root-domain onboarding, stop and review the
   [optional API fallback](#optional-dns-api-fallback).
3. Under **Destination Addresses**, add your iCloud inbox and complete the emailed
   verification. You can also use an existing verified destination. The configured
   destination must not be another address at `temp.kadli.org`.
4. Use literal address rules for `temp.kadli.org`. Cloudflare reserves catch-all rules
   for the apex domain. Leave root mail handling unchanged. Check for conflicting
   individual rules. For independently expiring aliases containing `+`, check
   subaddressing behavior so a deleted alias cannot fall back to its base address.
5. Reuse the site's API token if it still has **Zone > Email Routing Rules > Edit**
   for the `kadli.org` zone. Otherwise create a token with that permission and scope.
   Use the existing parent zone ID.

See [Cloudflare subdomains](https://developers.cloudflare.com/email-service/configuration/subdomains/)
and [routing rules](https://developers.cloudflare.com/email-service/configuration/email-routing-addresses/).

## Optional DNS API fallback

This provider-dependent operation changes DNS. Skip it when the dashboard setup succeeds. Before using it, check the [current API contract](https://developers.cloudflare.com/api/resources/email_routing/subresources/dns/methods/create/) and record the existing root and subdomain records. Stop if the request cannot be scoped to the subdomain.

This method successfully enabled `temp.kadli.org` on 2026-09-18 without changing
the root MX records. A public DNS check afterward confirmed that `kadli.org`
still used iCloud and `temp.kadli.org` used Cloudflare.

Use a temporary API token with **Zone > Zone Settings > Edit**, restricted to the
parent `kadli.org` zone. Run the following in PowerShell, supplying that zone's ID.

```powershell
$cfZone = Read-Host 'kadli.org Zone ID'
$cfToken = Read-Host 'Temporary Cloudflare API token' -AsSecureString
$cfCredential = [pscredential]::new('token', $cfToken)

$response = Invoke-RestMethod `
  -Method Post `
  -Uri "https://api.cloudflare.com/client/v4/zones/$cfZone/email/routing/dns" `
  -Headers @{ Authorization = "Bearer $($cfCredential.GetNetworkCredential().Password)" } `
  -ContentType 'application/json' `
  -Body '{"name":"temp.kadli.org"}'

$response | ConvertTo-Json -Depth 10
```

Keep the `name` body to scope the change to the subdomain. Verify root mail records again.
Confirm `success: true` and a result naming `temp.kadli.org` with `enabled: true`
and `status: ready`. Then complete destination verification and routing settings
as described above. The returned subdomain ID does not replace the parent zone ID
used by the site's `CLOUDFLARE_ZONE_ID` setting.

The temporary setup token can be revoked afterward. Keep the site's separate
Email Routing Rules token valid for alias creation, deletion, and expiry.

See the [DNS setup API](https://developers.cloudflare.com/api/resources/email_routing/subresources/dns/methods/create/)
and [subdomain payload clarification](https://github.com/cloudflare/terraform-provider-cloudflare/issues/5890).

## Server configuration and deployment

For a new deployment, include these values when preparing the private VM `.env`.
For a website upgrade follow the [release procedure](database.md#release-procedure)
so the migration job and web process use the same release.

```dotenv
FAKEMAIL_DOMAIN=temp.kadli.org
FAKEMAIL_FORWARD_TO=<verified-destination-inbox>
CLOUDFLARE_ZONE_ID=<parent-zone-id>
CLOUDFLARE_API_TOKEN=<routing-rules-token>
FAKEMAIL_CLEANUP_SECRET=<independent-random-secret>
```

Replace placeholders with the actual settings. Keep existing valid credentials.
Use at least 32 characters for the cleanup secret, shared by the website and worker.
An old `FAKEMAIL_DOMAIN=kadli.org` overrides the subdomain default. Both production
examples pass the settings through. Editing the checked-in example has no effect on the VM.

### Settings change on the current release

Only use this path with a healthy migrated database and the same pinned images
already present locally. Save the previous private settings. From the deployment
directory, preserve the existing project, file and env flags. Apply the settings
to both services without pulling a release or rerunning migrations.

```sh
docker compose config --quiet &&
docker compose up -d --no-deps --pull never --wait --wait-timeout 150 portfolio fakemail-cleanup &&
docker compose exec -T portfolio node scripts/readiness.mjs
```

Stop on failure. Restore the previous settings and repeat the configuration-only
step if necessary. Check that the worker is running and that the website returns
HTTP 204 before testing aliases.

### Cleanup timing

The worker sleeps 60 seconds between completed requests, leasing up to 12 jobs per batch and running at most four jobs
concurrently. An outage or backlog can delay expiration. The dashboard shows the
number of records awaiting cleanup. Failed jobs retry with increasing delays up
to an hour. Unconfirmed creations are reconciled by their unique rule name and
exact destination address. A mismatched rule remains pending for review.
Cloudflare DNS must be configured separately.

## Existing aliases and verification

Existing database rows and their Cloudflare rule IDs are preserved. Old `@kadli.org`
addresses are labeled as belonging to a previous domain, and are not silently renamed.
Create replacement aliases and update any accounts that used the old addresses.
Deleting or expiring an old entry only removes its Cloudflare rule. It cannot stop
delivery to an iCloud mailbox or iCloud catch-all.

Once DNS and deployment are ready, verify delivery.

1. Confirm `/admin/fakemail` shows `@temp.kadli.org` for new aliases.
2. Create a test alias and send to it from a different mailbox. Confirm it arrives
   in your verified destination inbox.
3. Delete it, then send a fresh message and confirm it is no longer forwarded.
4. Test a one-hour alias after expiry and check that the cleanup backlog drains.
5. Confirm a normal personal `@kadli.org` address still receives mail in iCloud.
