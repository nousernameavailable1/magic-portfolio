import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import vm from "node:vm";
import ts from "typescript";

const require = createRequire(import.meta.url);
function load(path, dependencies = {}, clock = Date, env = {}) {
  const exports = {};
  vm.runInNewContext(
    ts.transpileModule(readFileSync(new URL(path, import.meta.url), "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText,
    {
      exports,
      Buffer,
      Date: clock,
      process: { env },
      require: (name) =>
        name in dependencies ? dependencies[name] : name === "./database" ? {} : require(name),
    },
  );
  return exports;
}

test("login limits resist spoofed leading IPs, isolate scopes and expire", async () => {
  let now = 1_000_000;
  const { isLoginRateLimited: limited } = load("../src/lib/rate-limit.ts", {}, { now: () => now });
  for (let i = 0; i < 10; i++) assert.equal(await limited(`spoof-${i}, 192.0.2.1`, "admin"), false);
  assert.equal(await limited("new-spoof, 192.0.2.1", "admin"), true);
  assert.equal(await limited("192.0.2.2", "admin"), false);
  assert.equal(await limited("192.0.2.1", "page"), false);
  now += 15 * 60 * 1000;
  assert.equal(await limited("192.0.2.1", "admin"), false);
});

test("rotating addresses cannot bypass the global ceiling", async () => {
  const { isLoginRateLimited: limited } = load("../src/lib/rate-limit.ts");
  for (let i = 0; i < 100; i++) assert.equal(await limited(`192.0.2.${i}`, "admin"), false);
  assert.equal(await limited("198.51.100.1", "admin"), true);
  assert.equal(await limited("198.51.100.1", "page"), false);
});

for (const [path, scope, authModule] of [
  ["../src/app/api/admin/session/route.ts", "admin", "@/lib/admin-auth"],
  ["../src/app/api/authenticate/route.ts", "page", "@/lib/page-auth"],
]) {
  test(`${scope} route rejects throttled requests before parsing credentials`, async () => {
    const route = load(path, {
      "@/lib/rate-limit": {
        isLoginRateLimited: (address, actualScope) => {
          assert.equal(address, "192.0.2.1");
          assert.equal(actualScope, scope);
          return true;
        },
      },
      "@/lib/audit": { auditMutation: (_, handler) => handler },
      [authModule]: {},
      "@/lib/request-body": {},
      "@/lib/visitor-analytics": {},
      "next/server": { NextResponse: Response },
    });
    const response = await route.POST({
      headers: new Headers({ "x-forwarded-for": "192.0.2.1" }),
      json() {
        throw new Error("Throttled body must not be consumed");
      },
    });
    assert.equal(response.status, 429);
    assert.equal(response.headers.get("Retry-After"), "900");
    assert.equal(response.headers.get("Cache-Control"), "no-store");
  });
}

test("production quotas survive process changes and isolate endpoint keys", async () => {
  const counters = new Map();
  const db = {
    query: async (sql, values) => {
      if (sql.startsWith("DELETE")) return { rowCount: 0 };
      const [key, , limit] = values;
      const hits = counters.get(key) ?? 0;
      if (hits >= limit) return { rowCount: 0 };
      counters.set(key, hits + 1);
      return { rowCount: 1 };
    },
  };
  const instance = () =>
    load("../src/lib/rate-limit.ts", { "./database": { database: async () => db } }, Date, {
      NODE_ENV: "production",
      ADMIN_SESSION_SECRET: "test-only",
    });
  const server = instance();
  for (let i = 0; i < 5; i++)
    assert.equal(await server.isSubmissionRateLimited("192.0.2.3"), false);
  const restarted = instance();
  assert.equal(await restarted.isSubmissionRateLimited("192.0.2.3"), true);
  assert.equal(await restarted.isReactionRateLimited("192.0.2.3"), false);
  assert.ok([...counters.keys()].every((key) => /^[0-9a-f]{64}$/.test(key)));
});
