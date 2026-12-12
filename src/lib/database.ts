import { Pool } from "pg";

declare global {
  var portfolioDatabasePool: Pool | undefined;
}

export async function database() {
  if (!global.portfolioDatabasePool) {
    const { DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD } = process.env;

    if (!DB_HOST || !DB_NAME || !DB_USER || !DB_PASSWORD) {
      throw new Error("The database is not configured.");
    }

    global.portfolioDatabasePool = new Pool({
      host: DB_HOST,
      port: Number(DB_PORT ?? 5432),
      database: DB_NAME,
      user: DB_USER,
      password: DB_PASSWORD,
      max: 5,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 5_000,
      statement_timeout: 12_000,
      query_timeout: 15_000,
      idle_in_transaction_session_timeout: 20_000,
    });
    global.portfolioDatabasePool.on("error", () => {
      console.error("PostgreSQL idle client disconnected");
    });
  }

  return global.portfolioDatabasePool;
}
