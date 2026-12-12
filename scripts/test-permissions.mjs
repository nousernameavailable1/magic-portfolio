import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import vm from "node:vm";
import ts from "typescript";

const require = createRequire(import.meta.url);
function load(path, deps = {}, env = {}) {
  const exports = {};
  const source = readFileSync(new URL(`../src/${path}.ts`, import.meta.url), "utf8");
  const compiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  });
  const defaults = {
    "server-only": {},
    react: { cache: (fn) => fn },
    "next/server": { NextResponse: Response },
  };
  vm.runInNewContext(compiled.outputText, {
    exports,
    Buffer,
    URL,
    TextDecoder,
    Response,
    process: { env, cwd: process.cwd },
    require: (name) => deps[name] ?? defaults[name] ?? require(name),
  });
  return exports;
}
const registry = load("lib/route-registry");
const pageAuth = load("lib/page-auth");
const cookies = { get: () => undefined };
function policyFixture() {
  let result;
  const policy = load("lib/public-routes", {
    "./route-registry": registry,
    "./database": { database: async () => ({ query: async () => ({ rows: [result] }) }) },
  });
  const deps = { "@/lib/page-auth": pageAuth, "@/lib/public-routes": policy };
  const proxy = load("proxy", deps);
  const articles = load("utils/utils", {
    ...deps,
    "next/headers": { cookies: async () => cookies },
    "next/navigation": { notFound: () => assert.fail("missing MDX directory") },
  });
  const rss = load("app/api/rss/route", {
    ...deps,
    "@/utils/utils": articles,
    "@/resources": {
      baseURL: "https://example.org",
      blog: { title: "News", description: "Example" },
      person: { name: "Example Editor" },
    },
  });
  return {
    policy,
    proxy,
    articles,
    rss,
    set: (row) => {
      result = row;
    },
  };
}

test("the static proxy covers every public route and has no stale entries", () => {
  const { proxy } = policyFixture();
  const patterns = proxy.config.matcher;
  for (const { path, parent } of registry.publicRoutes) {
    assert.ok(
      patterns.some(
        (p) =>
          p === path ||
          (p.endsWith("/:path*") && (path === p.slice(0, -7) || path.startsWith(p.slice(0, -6)))),
      ),
      path,
    );
    if (parent) assert.equal(registry.routeFor(parent)?.path, parent);
  }
  for (const pattern of patterns)
    assert.ok(
      registry.publicRoutes.some((r) => r.path === pattern.replace("/:path*", "")),
      pattern,
    );
});

test("public MDX only returns permitted summaries, including after a lock or policy outage", async () => {
  const { policy, set, proxy, articles, rss } = policyFixture();
  const unlock = (path) => ({ path, locked: false, listed: true });
  set({
    version: "v1",
    settings: ["/blog", "/blog/password", "/projects", "/projects/simple-portfolio-builder"].map(
      unlock,
    ),
  });
  const initial = await policy.getRoutePolicy();
  for (const [collection, slug] of [
    ["blog", "password"],
    ["projects", "simple-portfolio-builder"],
  ]) {
    const posts = articles.listPosts(collection, initial, false);
    assert.equal(posts.length, 1);
    assert.equal(posts[0].slug, slug);
    assert.ok(posts.every((p) => !("content" in p)));
  }
  assert.equal(await articles.getArticle("blog", "seo"), undefined);
  assert.ok((await articles.getArticle("blog", "password")).content.length > 0);
  const feed = await rss.GET({ cookies });
  assert.equal(feed.status, 200);
  assert.equal(feed.headers.get("cache-control"), "private, no-store");
  assert.equal(feed.headers.get("vary"), "Cookie");
  const xml = await feed.text();
  assert.match(xml, /\/blog\/password/);
  assert.doesNotMatch(xml, /\/blog\/seo|<enclosure/);
  set({ version: "v1", settings: null });
  assert.equal(await policy.getRoutePolicy(), initial);
  set({ version: "v2", settings: [unlock("/blog/password")] });
  const locked = await policy.getRoutePolicy();
  assert.equal(policy.accessFor(locked, "/blog/password").locked, true);
  assert.equal(policy.accessFor(locked, "/blog/password").indexable, false);
  assert.equal((await rss.GET({ cookies })).status, 401);
  set({
    version: "v3",
    settings: [unlock("/blog"), { ...unlock("/blog/password"), listed: false }],
  });
  assert.equal(articles.listPosts("blog", await policy.getRoutePolicy(), false).length, 0);
  set(undefined);
  assert.equal((await rss.GET({ cookies })).status, 503);
  assert.equal(
    (await proxy.proxy({ nextUrl: new URL("https://example.org/blog"), cookies })).status,
    503,
  );
  set({ version: "v4", settings: [{ path: "/blog", locked: "no", listed: true }] });
  await assert.rejects(policy.getRoutePolicy(), /unavailable/);
});

test("return destinations normalize to local managed pages", () => {
  const { getReturnPath } = load("lib/return-path", { "./route-registry": registry });
  for (const value of [
    "//example.net",
    "/\\example.net",
    "/%5cexample.net",
    "/%2fexample.net",
    "/api/admin",
    "/admin",
    "/access",
    "/blog/%",
    "/blog/../admin",
    undefined,
  ]) {
    assert.equal(getReturnPath(value), "/");
  }
  assert.equal(getReturnPath("/notes/entry?q=2#heading"), "/notes/entry?q=2#heading");
});

test("independent signing keys, password rotation and per-session logout", async () => {
  const env = { PAGE_ACCESS_PASSWORD: "one", ADMIN_SESSION_SECRET: "secret".repeat(8) };
  const page = load("lib/page-auth", {}, env);
  assert.equal(page.createPageSession(), null);
  env.PAGE_SESSION_SECRET = "independent".repeat(4);
  const token = page.createPageSession();
  assert.equal(page.isValidPageSession(token), true);
  env.PAGE_ACCESS_PASSWORD = "two";
  assert.equal(page.isValidPageSession(token), false);
  const ids = new Set();
  const admin = load(
    "lib/admin-auth",
    {
      "./database": {
        database: async () => ({
          query: async (sql, [id]) => {
            if (sql.includes("INSERT INTO")) ids.add(id);
            if (sql.startsWith("DELETE FROM")) ids.delete(id);
            return { rowCount: ids.has(id) ? 1 : 0 };
          },
        }),
      },
    },
    env,
  );
  const a = await admin.createAdminSession(),
    b = await admin.createAdminSession();
  assert.ok(await admin.isValidAdminSession(a));
  await admin.revokeAdminSession(a);
  assert.equal(await admin.isValidAdminSession(a), false);
  assert.equal(await admin.isValidAdminSession(b), true);
});

test("JSON body bounds apply to actual bytes and reject non-object payloads", async () => {
  const { readObject } = load("lib/request-body");
  const parse = (body) =>
    readObject(
      new Request("https://example.org/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
      }),
      32,
    );
  for (const body of ["null", "[]", "{", '"bad"']) assert.equal((await parse(body)).status, 400);
  assert.equal((await parse(JSON.stringify({ a: "🙂".repeat(8) }))).status, 413);
  assert.equal((await parse('{"ok":true}')).ok, true);
});

test("missing moderation settings default to manual review", async () => {
  const wall = load("lib/wall", {
    "@/lib/database": { database: async () => ({ query: async () => ({ rows: [] }) }) },
  });
  assert.equal((await wall.prepareSubmission("test --bypass")).publishImmediately, false);
  assert.notEqual(
    (await wall.getWallBypassSettings()).suffix,
    (await wall.getWallBypassSettings()).suffix,
  );
});

test("production startup rejects examples, duplicate secrets and privileged database roles", () => {
  const { validateEnvironment } = load("lib/environment");
  const env = {
    DB_HOST: "db",
    DB_USER: "portfolio_app",
    DB_NAME: "portfolio",
    DB_PASSWORD: "test-only-password",
    PAGE_ACCESS_PASSWORD: "visitor-password",
    ADMIN_PASSWORD: "admin-password",
    ADMIN_SESSION_SECRET: "0123456789abcdef".repeat(3),
    PAGE_SESSION_SECRET: "abcdef0123456789".repeat(3),
  };
  validateEnvironment(env);
  for (const bad of [
    { DB_USER: "postgres" },
    { ADMIN_PASSWORD: "replace-with-a-unique-admin-password" },
    { PAGE_SESSION_SECRET: env.ADMIN_SESSION_SECRET },
    { PAGE_SESSION_SECRET: "a".repeat(40) },
    { PAGE_SESSION_SECRET: "" },
  ])
    assert.throws(() => validateEnvironment({ ...env, ...bad }));
});
