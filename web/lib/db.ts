import { Pool, type QueryResultRow } from "pg";

let pool: Pool | undefined;

export async function dbRows<T extends QueryResultRow>(sql: string, values: unknown[]) {
  if (!pool) {
    const connectionString = process.env.DORSE_SERVER_DB_URL;
    if (!connectionString || new URL(connectionString).username !== "dorse_server") {
      throw new Error("Invalid dorse_server connection configuration");
    }
    pool = new Pool({ connectionString, max: 5, connectionTimeoutMillis: 5000, statement_timeout: 5000 });
    pool.on("error", () => console.error("Veritabanı havuzunda bağlantı hatası."));
  }
  return (await pool.query<T>(sql, values)).rows;
}

export async function dbResult<T>(sql: string, ...values: unknown[]) {
  return (await dbRows<{ value: T }>(sql, values))[0].value;
}
