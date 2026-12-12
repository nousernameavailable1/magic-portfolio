import pg from "pg";
import { readdir, readFile } from "node:fs/promises";
import { tables } from "./schema.mjs";
const {
  DB_HOST: host,
  DB_PORT: port,
  DB_NAME: database,
  MIGRATION_PASSWORD: password,
} = process.env;
const db = new pg.Client({
  host,
  port,
  database,
  user: "portfolio_migrator",
  password,
  connectionTimeoutMillis: 10000,
});
const root = new URL("../migrations/", import.meta.url);
try {
  await db.connect();
  await db.query("BEGIN");
  await db.query("SET LOCAL lock_timeout='30s'");
  await db.query("SELECT pg_advisory_xact_lock(hashtext('portfolio_schema_migrations'))");
  await db.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
   name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
  const applied = new Set(
    (await db.query("SELECT name FROM schema_migrations")).rows.map((r) => r.name),
  );
  for (const file of (await readdir(root))
    .filter((n) => /^\d{3}_[a-z0-9_]+\.sql$/.test(n))
    .sort()) {
    const name = file.slice(0, -4);
    if (applied.has(name)) continue;
    console.log("Applying", name);
    await db.query(await readFile(new URL(file, root), "utf8"));
    await db.query("INSERT INTO schema_migrations(name) VALUES ($1)", [name]);
  }
  for (const [table, columns] of Object.entries(tables)) {
    await db.query(`SELECT ${columns} FROM public.${table} LIMIT 0`);
    const readOnly = ["schema_migrations", "route_policy_version"].includes(table);
    await db.query(
      `GRANT ${readOnly ? "SELECT" : "SELECT,INSERT,UPDATE,DELETE"} ON public.${table} TO portfolio_app`,
    );
  }
  for (const name of [
    "wall_submissions",
    "site_visits",
    "notes",
    "random_messages",
    "fakemail_aliases",
    "ride_reviews",
  ]) {
    await db.query(`GRANT USAGE ON SEQUENCE public.${name}_id_seq TO portfolio_app`);
  }
  const {
    rows: [ok],
  } = await db.query(`SELECT 1 FROM route_policy_version WHERE id
 AND EXISTS (SELECT FROM pg_trigger WHERE tgrelid='public_route_locks'::regclass AND tgname='route_settings_changed' AND tgenabled IN ('O','A'))
 AND to_regclass('fakemail_aliases_active_email_idx') IS NOT NULL
 AND to_regclass('wall_reactions_pkey') IS NOT NULL`);
  if (!ok) throw new Error("Schema validation failed. Check indexes and route policy trigger.");
  await db.query("COMMIT");
} catch (error) {
  await db.query("ROLLBACK").catch(() => {});
  throw error;
} finally {
  await db.end();
}
