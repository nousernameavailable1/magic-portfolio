// Run once as the database owner, and again only when rotating credentials.
import pg from "pg";
const {
  DB_HOST: host,
  DB_PORT: port,
  DB_NAME: database,
  POSTGRES_USER: user = "portfolio",
  POSTGRES_PASSWORD: password,
  MIGRATION_PASSWORD,
  APP_DB_PASSWORD,
} = process.env;
const credentials = { portfolio_migrator: MIGRATION_PASSWORD, portfolio_app: APP_DB_PASSWORD };
const client = new pg.Client({ host, port, database, user, password });
if (
  new Set([password, ...Object.values(credentials)]).size !== 3 ||
  [password, ...Object.values(credentials)].some(
    (s) => !s || s.length < 16 || /^replace-|^change/i.test(s),
  )
) {
  throw new Error("Configure three distinct database passwords before provisioning.");
}
try {
  await client.connect();
  await client.query("BEGIN");
  for (const [role, secret] of Object.entries(credentials)) {
    const existing = await client.query("SELECT 1 FROM pg_roles WHERE rolname=$1", [role]);
    await client.query(`${existing.rowCount ? "ALTER" : "CREATE"} ROLE ${role}
     LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD ${pg.escapeLiteral(secret)}`);
  }
  await client.query(`REVOKE CREATE ON SCHEMA public FROM PUBLIC;
   GRANT CREATE, USAGE ON SCHEMA public TO portfolio_migrator;
   GRANT USAGE ON SCHEMA public TO portfolio_app;`);
  // Transfer only known objects in an existing portfolio installation.
  const { tables } = await import("./schema.mjs");
  for (const name of Object.keys(tables)) {
    await client.query(`ALTER TABLE IF EXISTS public.${name} OWNER TO portfolio_migrator`);
  }
  await client.query("COMMIT");
} finally {
  await client.end();
}
