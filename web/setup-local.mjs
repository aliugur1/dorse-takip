import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { rename, unlink, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { Client } from "pg";

const root = fileURLToPath(new URL("../", import.meta.url));
const cli = fileURLToPath(new URL("../node_modules/.bin/supabase", import.meta.url));
const destination = new URL("./.env.local", import.meta.url);
const mobile = new URL("../mobile/.env.local", import.meta.url);
const temporary = new URL("./.env.local." + randomBytes(8).toString("hex"), import.meta.url);

async function setup() {
  const status = JSON.parse(execFileSync(cli, ["status", "-o", "json"], {
    cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"],
  }));
  const key = status.PUBLISHABLE_KEY;
  const api = new URL(status.API_URL);
  const database = new URL(status.DB_URL);
  const loopback = new Set(["127.0.0.1", "localhost", "[::1]"]);
  if (!key?.startsWith("sb_publishable_") || !loopback.has(api.hostname) || !loopback.has(database.hostname)) {
    throw new Error("Yerel Supabase adresi ve herkese açık API anahtarı gerekli.");
  }

  const admin = new Client({ connectionString: database.href, connectionTimeoutMillis: 5000 });
  const password = randomBytes(32).toString("hex");
  database.username = "dorse_server";
  database.password = password;
  const settings = [
    ["SUPABASE_URL", api.origin],
    ["SUPABASE_PUBLISHABLE_KEY", key],
    ["DORSE_SERVER_DB_URL", database.href],
    ["DORSE_PAIRING_SECRET", randomBytes(32).toString("hex")],
  ];

  await writeFile(temporary, settings.map(([name, value]) => name + "=" + value).join("\n") + "\n",
    { mode: 0o600, flag: "wx" });
  try {
    await admin.connect();
    await admin.query("begin");
    // The hex-only password cannot contain SQL metacharacters.
    await admin.query("alter role dorse_server password '" + password + "'");
    await admin.query("commit");
    await rename(temporary, destination);
    const emulatorApi = new URL(api.origin);
    emulatorApi.hostname = "10.0.2.2";
    await writeFile(mobile, [
      "EXPO_PUBLIC_SUPABASE_URL=" + emulatorApi.origin,
      "EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=" + key,
      "EXPO_PUBLIC_DORSE_API_URL=http://10.0.2.2:3000",
      "",
    ].join("\n"), { mode: 0o600 });
  } finally {
    await admin.end();
    await unlink(temporary).catch(() => {});
  }
}

try {
  await setup();
  console.log("web/.env.local ve mobile/.env.local hazır.");
} catch {
  console.error("Yerel web kurulumu tamamlanamadı. Supabase yığınını ve migration’ları kontrol edin, ardından komutu tekrar çalıştırın.");
  process.exitCode = 1;
}
