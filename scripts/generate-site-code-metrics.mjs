import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { execFileSync } from "node:child_process";
const layers = [
  {
    label: "Interface",
    files: 0,
    lines: 0,
    detail: "src/components · Reusable views and feature interactions.",
  },
  {
    label: "Routes & content",
    files: 0,
    lines: 0,
    detail: "src/app · Pages, API handlers, layouts, styles and MDX entries.",
  },
  {
    label: "Server & utilities",
    files: 0,
    lines: 0,
    detail: "src/lib + src/utils · Data access, authorization and shared helpers.",
  },
  {
    label: "Configuration & other",
    files: 0,
    lines: 0,
    detail: "Remaining src files · Resources, types and application setup.",
  },
];
const languages = [
  {
    label: "TypeScript / TSX",
    files: 0,
    lines: 0,
    detail: "Application behavior, components and typed server code.",
  },
  {
    label: "Styles",
    files: 0,
    lines: 0,
    detail: "CSS and SCSS, including responsive layouts and interaction states.",
  },
  {
    label: "MDX",
    files: 0,
    lines: 0,
    detail: "Long-form project and blog content stored alongside the code.",
  },
  {
    label: "JavaScript",
    files: 0,
    lines: 0,
    detail: "JavaScript source and module files within src.",
  },
];
const extensions = new Map([
  [".ts", 0],
  [".tsx", 0],
  [".css", 1],
  [".scss", 1],
  [".mdx", 2],
  [".js", 3],
  [".mjs", 3],
  [".cjs", 3],
]);

const ignored = new Set([
  ".agents",
  ".git",
  ".next",
  ".vscode",
  "node_modules",
  "public",
  "coverage",
  "out",
  "build",
]);
const source = { directoryCount: 0, totalFileCount: 0, fileCount: 0, nonEmptyLineCount: 0 };
const code = { fileCount: 0, nonEmptyLineCount: 0 };
async function walk(parts = []) {
  const dir = join(process.cwd(), ...parts);
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (ignored.has(entry.name)) continue;
      if (parts[0] === "src") source.directoryCount++;
      await walk([...parts, entry.name]);
      continue;
    }
    if (!entry.isFile() || entry.name === "next-env.d.ts") continue;
    const inSource = parts[0] === "src";
    if (inSource) source.totalFileCount++;
    const ext = extname(entry.name);
    const language = extensions.get(ext);
    if (language === undefined && ![".sql", ".py"].includes(ext) && entry.name !== "Dockerfile")
      continue;
    const lines = (await readFile(path, "utf8"))
      .split(/\r?\n/)
      .filter((line) => line.trim()).length;
    code.fileCount++;
    code.nonEmptyLineCount += lines;
    if (!inSource || language === undefined) continue;
    source.fileCount++;
    source.nonEmptyLineCount += lines;
    const root = parts[1];
    const layer =
      root === "components" ? 0 : root === "app" ? 1 : ["lib", "utils"].includes(root) ? 2 : 3;
    for (const measure of [layers[layer], languages[language]]) {
      measure.files++;
      measure.lines += lines;
    }
  }
}
await walk();
let revision = process.env.DEPLOYMENT_COMMIT_SHA || process.env.GITHUB_SHA;
if (!revision) {
  try {
    revision = execFileSync("git", ["rev-parse", "HEAD"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    revision = null;
  }
}
const metrics = {
  ...code,
  source,
  layers,
  languages: languages.filter((l) => l.files),
  revision,
  builtAt: new Date().toISOString(),
};
await mkdir("public", { recursive: true });
await writeFile("public/site-code-metrics.json", JSON.stringify(metrics) + "\n");
