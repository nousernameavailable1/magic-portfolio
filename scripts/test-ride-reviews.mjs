import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import ts from "typescript";

function load(path, dependencies) {
  const exports = {};
  const source = readFileSync(new URL(path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  vm.runInNewContext(outputText, { exports, require: (name) => dependencies[name] });
  return exports;
}

function rideForm(review, name = "", stars = 4) {
  const form = new FormData();
  form.set("receipt", "f4b46774-b006-4d88-8234-89bb72b6bf99");
  form.set("stars", String(stars));
  form.set("name", name);
  form.set("review", review);
  return form;
}

test("ride templates keep legacy discounts and calculate one discount per rating", () => {
  const invoiceDocument = load("../src/lib/invoice-document.ts", {});
  const { defaultRideInvoiceTemplate, parseRideInvoiceTemplate, rideInvoiceDocument } = load(
    "../src/lib/ride-invoice-template.ts",
    { "./invoice-document": invoiceDocument },
  );
  const defaults = defaultRideInvoiceTemplate("The driver");
  assert.equal(defaults.items.length, 21);
  assert.ok(defaults.items.every(({ preset }) => preset));
  const withCustom = parseRideInvoiceTemplate({
    ...defaults,
    items: [
      ...defaults.items.map((item, index) =>
        index === 0 ? { ...item, description: "Renamed preset" } : item,
      ),
      {
        description: "Custom charge",
        quantity: "1",
        unitPrice: "1.00",
        enabled: true,
        preset: false,
      },
    ],
  });
  assert.equal(withCustom.items[0].preset, true);
  assert.equal(withCustom.items.at(-1).preset, false);
  assert.equal(rideInvoiceDocument(defaults, "Rider", 4).items.length, 3);
  const allEnabled = parseRideInvoiceTemplate({
    ...defaults,
    items: defaults.items.map((item) => ({ ...item, enabled: true })),
  });
  assert.equal(rideInvoiceDocument(allEnabled, "Rider", 4).items.length, 21);
  assert.equal(rideInvoiceDocument(allEnabled, "Rider", 5).total, 0);
  const legacy = parseRideInvoiceTemplate({
    ...defaults,
    items: defaults.items.filter(({ enabled }) => enabled).map(({ enabled, ...item }) => item),
    discounts: undefined,
    discountType: "fixed",
    discount: "2.50",
  });
  for (const stars of [1, 2, 3, 4]) {
    assert.equal(rideInvoiceDocument(legacy, "Rider", stars).total, 2250);
  }

  for (const count of [32, 33, 50]) {
    const items = Array.from({ length: count }, (_, i) => ({
      description: `Legacy ${i}`,
      quantity: "1",
      unitPrice: "1.00",
    }));
    const parsed = parseRideInvoiceTemplate({ ...defaults, items });
    assert.equal(parsed.items.length, 50);
    assert.equal(parsed.items[count - 1].description, `Legacy ${count - 1}`);
  }

  const customized = parseRideInvoiceTemplate({
    ...defaults,
    discounts: {
      1: { discountType: "none", discount: "0" },
      2: { discountType: "fixed", discount: "2.50" },
      3: { discountType: "percent", discount: "20" },
      4: { discountType: "percent", discount: "40" },
    },
  });
  assert.deepEqual(
    [1, 2, 3, 4, 5].map((stars) => rideInvoiceDocument(customized, "Rider", stars).total),
    [2500, 2250, 2000, 1500, 0],
  );
  assert.throws(
    () =>
      parseRideInvoiceTemplate({
        ...customized,
        discounts: {
          ...customized.discounts,
          2: {
            discountType: "percent",
            discount: "101",
          },
        },
      }),
    /2-star discount/,
  );
});

test("public history queries approved Uber reviews and maps driver replies", async () => {
  const date = new Date("2026-01-02T12:00:00Z");
  const { getRideReviews, RIDE_REVIEWS_PER_PAGE } = load("../src/lib/wall.ts", {
    "@/lib/database": {
      database: async () => ({
        query: async (sql, params) => {
          assert.match(sql, /FROM ride_reviews WHERE status='approved'/);
          assert.match(sql, /ORDER BY pinned DESC,\s*published_at DESC,\s*id DESC/);
          assert.deepEqual(Array.from(params), [RIDE_REVIEWS_PER_PAGE, RIDE_REVIEWS_PER_PAGE]);
          return {
            rows: [
              {
                id: 1,
                stars: 4,
                body: "Great music",
                status: "approved",
                reviewer_name: null,
                admin_note: "Thanks for the playlist!",
                created_at: date,
                published_at: date,
              },
            ],
          };
        },
      }),
    },
  });
  const [review] = await getRideReviews({ page: 2 });
  assert.equal(review.comment, "Thanks for the playlist!");
  assert.equal(review.stars, 4);
  assert.equal(review.reviewerName, null);
});

for (const example of [
  { review: "", body: "", enabled: true, status: "pending" },
  { review: "Smooth ride", name: "Alex", body: "Smooth ride", enabled: true, status: "pending" },
  { review: "Smooth ride --TEST", body: "Smooth ride", enabled: true, status: "approved" },
  { review: "Smooth ride --test", body: "Smooth ride --test", enabled: false, status: "pending" },
  {
    review: "Great ride",
    body: "Great ride",
    name: "Sam",
    stars: 5,
    invoices: true,
    status: "pending",
  },
  {
    review: "Good ride",
    body: "Good ride",
    name: "Sam",
    stars: 4,
    invoices: true,
    status: "pending",
  },
  { review: "Anonymous ride", body: "Anonymous ride", invoices: true, status: "pending" },
]) {
  test(`ride submission ${JSON.stringify(example.review)} with bypass ${example.enabled}`, async () => {
    let inserted;
    let invoice;
    const client = {
      query: async (sql, params) => {
        if (/^(BEGIN|COMMIT)$/.test(sql)) return { rows: [] };
        if (sql.includes("FROM ride_invoice_settings")) {
          return { rows: [{ enabled: Boolean(example.invoices) }] };
        }
        if (sql.startsWith("UPDATE ride_reviews")) {
          assert.equal(params[1], "invoice-id");
          assert.equal(params[2], "invoice-token");
          return { rows: [] };
        }
        assert.match(sql, /INSERT INTO ride_reviews/);
        inserted = Array.from(params);
        return { rows: [{ status: params[4] }] };
      },
      release() {},
    };
    const database = async () => ({
      query: async (sql) => {
        assert.match(sql, /FROM uber_bypass_settings/);
        return { rows: [{ enabled: Boolean(example.enabled), suffix: "--test" }] };
      },
      connect: async () => client,
    });
    const wall = load("../src/lib/wall.ts", { "@/lib/database": { database } });
    const invoiceDocument = load("../src/lib/invoice-document.ts", {});
    const template = load("../src/lib/ride-invoice-template.ts", {
      "./invoice-document": invoiceDocument,
    });
    const rideInvoices = load("../src/lib/ride-invoices.ts", {
      "./database": { database },
      "./ride-invoice-template": template,
      "./invoices": {
        createIssuedInvoice: async (document, transaction, source) => {
          assert.equal(transaction, client);
          assert.equal(source, "ride");
          invoice = document;
          return { id: "invoice-id" };
        },
      },
      "node:crypto": { randomUUID: () => "invoice-token" },
    });
    const { submitRideReview } = load("../src/app/uber/actions.ts", {
      "@/lib/invoice-document": invoiceDocument,
      "@/lib/wall": wall,
      "@/lib/ride-invoices": rideInvoices,
      "@/lib/public-routes": {
        getRoutePolicy: async () => ({}),
        accessFor: () => ({ enabled: true, locked: false }),
      },
      "@/lib/rate-limit": { isRideReviewRateLimited: () => false },
      "@/resources/content": { person: { name: "The driver" } },
      "next/headers": { headers: async () => new Headers() },
      "next/cache": { revalidatePath: (path) => assert.equal(path, "/uber") },
    });
    const stars = example.stars ?? 4;
    const form = rideForm(example.review, example.name, stars);
    const result = await submitRideReview(null, form);
    assert.equal(result.saved, true);
    assert.equal(result.published, example.status === "approved");
    assert.deepEqual(inserted, [
      form.get("receipt"),
      stars,
      example.name ?? null,
      example.body,
      example.status,
    ]);
    if (example.invoices && example.name) {
      assert.equal(invoice.sender, example.name);
      assert.equal(invoice.recipient, "The driver");
      assert.equal(invoice.total, stars === 5 ? 0 : 2500);
      assert.equal(invoice.discountValue, stars === 5 ? 10000 : 0);
      assert.doesNotMatch(invoice.note, /for fun/i);
      assert.equal(result.invoiceToken, "invoice-token");
    } else {
      assert.equal(invoice, undefined);
      assert.equal(result.invoiceToken, null);
    }
  });
}

test("receipt retries recover the original invoice only for an identical review", async () => {
  const original = ["receipt", "Alex", 4, "Smooth ride"];
  let rolledBack = false;
  const client = {
    release() {},
    async query(sql, values) {
      if (sql === "ROLLBACK") rolledBack = true;
      if (sql.includes("LEFT JOIN invoices")) {
        assert.match(sql, /IS NOT DISTINCT FROM/);
        return {
          rows: original.every((v, i) => v === values[i])
            ? [{ status: "approved", invoice_token: "original" }]
            : [],
        };
      }
      return { rows: [] };
    },
  };
  const { saveRideRating, ReceiptConflict } = load("../src/lib/ride-invoices.ts", {
    "./database": { database: async () => ({ connect: async () => client }) },
  });
  const input = {
    receipt: "receipt",
    name: "Alex",
    stars: 4,
    body: "Smooth ride",
    driver: "Driver",
    publishImmediately: false,
  };
  assert.equal((await saveRideRating(input)).invoiceToken, "original");
  for (const change of [{ stars: 3 }, { body: "Changed" }, { name: null }]) {
    rolledBack = false;
    await assert.rejects(saveRideRating({ ...input, ...change }), ReceiptConflict);
    assert.ok(rolledBack);
  }
});
