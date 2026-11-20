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

function rideForm(review, name = "") {
  const form = new FormData();
  form.set("receipt", "f4b46774-b006-4d88-8234-89bb72b6bf99");
  form.set("stars", "4");
  form.set("name", name);
  form.set("review", review);
  return form;
}

test("public history queries approved Uber reviews and maps driver replies", async () => {
  const date = new Date("2026-01-02T12:00:00Z");
  const { getRideReviews, RIDE_REVIEWS_PER_PAGE } = load("../src/lib/wall.ts", {
    "@/lib/database": {
      database: async () => ({
        query: async (sql, params) => {
          assert.match(sql, /FROM ride_reviews WHERE .*status = \$1/);
          assert.match(sql, /ORDER BY pinned DESC, published_at DESC/);
          assert.deepEqual(Array.from(params), [
            "approved",
            RIDE_REVIEWS_PER_PAGE,
            RIDE_REVIEWS_PER_PAGE,
          ]);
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
]) {
  test(`ride submission ${JSON.stringify(example.review)} with bypass ${example.enabled}`, async () => {
    let inserted;
    const database = async () => ({
      query: async (sql, params) => {
        if (sql.includes("FROM uber_bypass_settings")) {
          return { rows: [{ enabled: example.enabled, suffix: "--test" }] };
        }
        assert.match(sql, /INSERT INTO ride_reviews/);
        inserted = Array.from(params);
        return { rows: [{ status: params[4] }] };
      },
    });
    const wall = load("../src/lib/wall.ts", { "@/lib/database": { database } });
    const { submitRideReview } = load("../src/app/uber/actions.ts", {
      "@/lib/database": { database },
      "@/lib/wall": wall,
      "@/lib/public-routes": { isPublicRouteLocked: async () => false },
      "@/lib/rate-limit": { isRideReviewRateLimited: () => false },
      "next/headers": { headers: async () => new Headers() },
      "next/cache": { revalidatePath: (path) => assert.equal(path, "/uber") },
    });
    const form = rideForm(example.review, example.name);
    const result = await submitRideReview(null, form);
    assert.equal(result.saved, true);
    assert.equal(result.published, example.status === "approved");
    assert.deepEqual(inserted, [
      form.get("receipt"),
      4,
      example.name ?? null,
      example.body,
      example.status,
    ]);
  });
}
