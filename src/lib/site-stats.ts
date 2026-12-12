import "server-only";
import { getPortfolioSourceMetrics } from "./portfolio-case-study";
export async function getPublicSiteStats() {
  const processUptimeSeconds = Math.floor(process.uptime());
  const metrics = await getPortfolioSourceMetrics().catch(() => null);
  const code = {
    available: !!metrics,
    fileCount: metrics?.fileCount ?? 0,
    nonEmptyLineCount: metrics?.nonEmptyLineCount ?? 0,
  };
  const source = {
    available: !!metrics,
    ...(metrics?.source ?? {
      fileCount: 0,
      directoryCount: 0,
      totalFileCount: 0,
      nonEmptyLineCount: 0,
    }),
  };

  return {
    checkedAt: new Date(),
    processUptimeSeconds,
    startedAt: new Date(Date.now() - processUptimeSeconds * 1_000),
    nodeVersion: process.version.replace(/^v/, ""),
    code,
    source,
  };
}
