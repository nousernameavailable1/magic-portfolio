# Audit and release archive

Use [current release instructions](../database.md#release-procedure) for deployments and [security maintenance](../security.md) for ongoing policy. Items below describe earlier revisions.

## 12 December 2026 engineering review

The [original 60-finding audit](2026-12-12-full-codebase-audit.md) describes [fb7270e](https://github.com/nousernameavailable1/magic-portfolio/tree/fb7270e389de7d17b11f3b1cc6ceffda6c54474c). The [implementation record](../audit-fixes-2026-12-12.md) documents [ae8eaaf](https://github.com/nousernameavailable1/magic-portfolio/commit/ae8eaaf67eb8785f84f2c19ef350c46ac10cb4d6), including its verification limits. Findings 01, 05, 29 and 46 were excluded from that implementation. The original audit's instructions, test counts and file positions belong to the earlier snapshot.

The original report is preserved verbatim. Use these revision-pinned links in place of the machine-specific links in its architecture table and finding 03.

| Original reference | Audited snapshot |
|---|---|
| Repository | [Root](https://github.com/nousernameavailable1/magic-portfolio/tree/fb7270e389de7d17b11f3b1cc6ceffda6c54474c) |
| Routes and handlers | [src/app](https://github.com/nousernameavailable1/magic-portfolio/tree/fb7270e389de7d17b11f3b1cc6ceffda6c54474c/src/app) |
| UI | [src/components](https://github.com/nousernameavailable1/magic-portfolio/tree/fb7270e389de7d17b11f3b1cc6ceffda6c54474c/src/components) |
| Server and feature logic | [src/lib](https://github.com/nousernameavailable1/magic-portfolio/tree/fb7270e389de7d17b11f3b1cc6ceffda6c54474c/src/lib) |
| Content and configuration | [src/resources](https://github.com/nousernameavailable1/magic-portfolio/tree/fb7270e389de7d17b11f3b1cc6ceffda6c54474c/src/resources) |
| Scripts | [scripts](https://github.com/nousernameavailable1/magic-portfolio/tree/fb7270e389de7d17b11f3b1cc6ceffda6c54474c/scripts) |
| Bridge | [deploy/host-agent](https://github.com/nousernameavailable1/magic-portfolio/tree/fb7270e389de7d17b11f3b1cc6ceffda6c54474c/deploy/host-agent) |
| Documentation | [docs](https://github.com/nousernameavailable1/magic-portfolio/tree/fb7270e389de7d17b11f3b1cc6ceffda6c54474c/docs) |
| Finding 03 | [src/lib/public-routes.ts, lines 103–140](https://github.com/nousernameavailable1/magic-portfolio/blob/fb7270e389de7d17b11f3b1cc6ceffda6c54474c/src/lib/public-routes.ts#L103-L140) |

## Sass watcher

On 18 November 2026 the maintenance notes recorded the optional Sass watcher as a source of `picomatch` under [GHSA-fc5q-39xc-vjpf](https://github.com/advisories/GHSA-fc5q-39xc-vjpf). The [Sass-scoped override](../../package.json) substitutes an empty package for `@parcel/watcher`. Next.js handles application stylesheet watching. For standalone Sass watch mode use polling.

When upgrading Sass or the watcher, review the advisory again and inspect the [resolved dependency tree](../../package-lock.json). Recheck development watching and production compilation before retiring the override.

## Earlier OCI security patch

[The October 2026 security change](https://github.com/nousernameavailable1/magic-portfolio/commit/e57d51c443f355622dfd7a4f51da55ebb2b2ba57) covered dependency updates, login limits and the non-root runtime. Its [original deployment notes](https://github.com/nousernameavailable1/magic-portfolio/blob/e57d51c443f355622dfd7a4f51da55ebb2b2ba57/docs/security.md) described pinning a website image, checking the running UID and revision, and restoring a previous Compose file for a website-only rollback. The author recorded no local Docker or VM validation for that patch.

That rollback assumed an unchanged schema. Later releases introduced separate database roles, bootstrap and a migration job. Follow the [current recovery decision](../database.md#verify-and-recover) for those releases.
