// Run against a disposable, newly provisioned PostgreSQL database in CI.
import assert from "node:assert/strict";
import pg from "pg";
const {
  DB_HOST: host,
  DB_PORT: port,
  DB_NAME: database,
  DB_USER: user,
  DB_PASSWORD: password,
} = process.env;
const db = new pg.Client({ host, port, database, user, password });
try {
  await db.connect();
  await db.query("BEGIN");
  const first = async (sql) => (await db.query(sql)).rows[0];
  const role = await first(`SELECT rolsuper,rolcreatedb,rolcreaterole,
    has_schema_privilege('public','CREATE') AS ddl,
    has_table_privilege('schema_migrations','INSERT') AS can_migrate,
    has_table_privilege('route_policy_version','UPDATE') AS can_set_version
    FROM pg_roles WHERE rolname=current_user`);
  assert.ok(role && Object.values(role).every((v) => v === false));
  const policy = () => first("SELECT version FROM route_policy_version WHERE id");
  const { version } = await policy();
  await db.query(
    "INSERT INTO public_route_locks(path,locked,listed) VALUES ('/wall',false,true) ON CONFLICT(path) DO UPDATE SET locked=false",
  );
  assert.notEqual((await policy()).version, version);
  assert.equal((await first("SELECT enabled FROM wall_bypass_settings WHERE id")).enabled, false);
  await db.query("INSERT INTO wall_submissions(body,status) VALUES ('test message','pending')");
  await assert.rejects(db.query("CREATE TABLE public.forbidden_example(id int)"), {
    code: "42501",
  });
} finally {
  await db.query("ROLLBACK").catch(() => {});
  await db.end();
}
