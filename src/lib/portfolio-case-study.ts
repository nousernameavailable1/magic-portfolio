import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
export type SourceMeasure = { label: string; files: number; lines: number; detail: string };
export type PortfolioSourceMetrics = { layers: SourceMeasure[]; languages: SourceMeasure[] };

type Counts = { fileCount: number; nonEmptyLineCount: number };
type Metrics = PortfolioSourceMetrics &
  Counts & {
    source: Counts & { directoryCount: number; totalFileCount: number };
    builtAt: string;
    revision: string | null;
  };
let snapshot: Promise<Metrics> | undefined;
export function getPortfolioSourceMetrics() {
  snapshot ??= readFile(join(process.cwd(), "public/site-code-metrics.json"), "utf8").then(
    (raw) => {
      const data = JSON.parse(raw) as Metrics;
      if (!data.source || !data.languages || !data.layers)
        throw new Error("Regenerate source metrics");
      return data;
    },
  );
  return snapshot;
}
