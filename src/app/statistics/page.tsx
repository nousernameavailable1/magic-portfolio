import { DesktopStatistics } from "@/components/statistics/DesktopStatistics";
import { getPortfolioSourceMetrics } from "@/lib/portfolio-case-study";

import { getPublicSiteStats } from "@/lib/site-stats";
import { getSiteText } from "@/lib/site-text";

import { Column } from "@once-ui-system/core";

import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Statistics",

  description: "Live statistics for Talal Kadli's portfolio.",
};

export default async function StatsPage() {
  const [stats, source, text] = await Promise.all([
    getPublicSiteStats(),
    getPortfolioSourceMetrics().catch(() => null),
    getSiteText("statistics"),
  ]);

  return (
    <Column maxWidth="l" fillWidth gap="24" paddingY="24">
      <DesktopStatistics
        stats={stats}
        source={source}
        description={text["statistics.description"]}
      />
    </Column>
  );
}
