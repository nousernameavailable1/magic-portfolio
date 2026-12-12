import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import vm from "node:vm";
import ts from "typescript";

const require = createRequire(import.meta.url);
function load(name, deps = {}, fetch) {
  const source = readFileSync(new URL(`../src/lib/${name}.ts`, import.meta.url), "utf8");
  const exports = {};
  vm.runInNewContext(
    ts.transpileModule(source, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText,
    {
      exports,
      fetch,
      AbortSignal,
      process: {
        env: {
          CLOUDFLARE_API_TOKEN: "fake",
          CLOUDFLARE_ZONE_ID: "mock",
          FAKEMAIL_DOMAIN: "mail.example.org",
          FAKEMAIL_FORWARD_TO: "receiver@example.org",
        },
      },
      require: (name) => deps[name] ?? require(name),
    },
  );
  return exports;
}
const aliases = load("alias-name");
const service = (query, fetch) =>
  load(
    "fakemail",
    {
      "server-only": {},
      "./database": { database: async () => ({ query }) },
      "./alias-name": aliases,
      "./list-page": {},
    },
    fetch,
  );

test("alias validation and a lost creation response leave an identifiable pending reservation", async () => {
  assert.equal(aliases.validAlias("invalid alias", "mail.example.org"), false);
  assert.equal(aliases.validAlias("newsletter-1", "mail.example.org"), true);
  let operation,
    marked = false;
  const api = service(
    async (sql, values) => {
      if (sql.includes("INSERT INTO fakemail_aliases")) {
        operation = values[3];
        return { rowCount: 1, rows: [{ id: "1" }] };
      }
      assert.match(sql, /Unconfirmed creation/);
      assert.match(sql, /cloudflare_rule_id IS NULL/);
      marked = true;
    },
    async (_, options) => {
      assert.ok(operation);
      assert.equal(JSON.parse(options.body).name, `Fakemail ${operation}`);
      assert.ok(options.signal);
      throw new Error("Lost response");
    },
  );
  await assert.rejects(
    api.createFakemailAlias({ localPart: "newsletter-1", mode: "custom", expiresIn: "1h" }),
    /could not be reached/,
  );
  assert.ok(marked);
});

test("reconciliation only removes a matching operation and address, including on later pages", async () => {
  for (const matching of [false, true]) {
    const email = "test@mail.example.org";
    let deleted = false,
      retry = false;
    const api = service(
      async (sql) => {
        if (sql.includes("WITH due")) {
          assert.match(sql, /FOR UPDATE SKIP LOCKED/);
          return {
            rows: [
              {
                id: "1",
                email,
                operation_id: "expected",
                cloudflare_rule_id: null,
                created_at: new Date(),
              },
            ],
          };
        }
        if (sql.includes("count(*)")) return { rows: [{ total: matching ? 0 : 1 }] };
        if (sql.includes("Cleanup pending")) retry = true;
        else assert.match(sql, /SET deleted_at/);
        return { rowCount: 1 };
      },
      async (url, options) => {
        assert.ok(options.signal);
        if (options.method === "DELETE") {
          assert.match(url, /\/rules\/ours$/);
          deleted = true;
          return new Response(null, { status: 404 });
        }
        const first = url.includes("?page=1&");
        return Response.json({
          success: true,
          result_info: { total_pages: 2 },
          result: [
            {
              id: first ? "other" : "ours",
              name: first ? "Fakemail unrelated" : "Fakemail expected",
              matchers: [
                {
                  type: "literal",
                  field: "to",
                  value: matching ? email : "different@mail.example.org",
                },
              ],
            },
          ],
        });
      },
    );
    const report = await api.cleanupExpiredFakemailAliases();
    assert.equal(deleted, matching);
    assert.equal(retry, !matching);
    assert.equal(report.failed, matching ? 0 : 1);
    assert.equal(report.backlog, matching ? 0 : 1);
  }
});

test("one failing rule does not block other aliases and at most four requests run concurrently", async () => {
  let pending = 0,
    peak = 0;
  const api = service(
    async (sql) => {
      if (sql.includes("WITH due"))
        return {
          rows: Array.from({ length: 12 }, (_, i) => ({
            id: String(i),
            cloudflare_rule_id: String(i),
          })),
        };
      if (sql.includes("count(*)")) return { rows: [{ total: 1 }] };
      return { rowCount: 1 };
    },
    async (url) => {
      peak = Math.max(peak, ++pending);
      await new Promise((resolve) => setImmediate(resolve));
      pending--;
      if (url.endsWith("/0")) throw new Error("offline");
      return Response.json({ success: true });
    },
  );
  const report = await api.cleanupExpiredFakemailAliases();
  assert.equal(peak, 4);
  assert.equal(report.failed, 1);
  assert.equal(report.deleted, 11);
});
