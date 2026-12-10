import { spawn } from "node:child_process";
import { createServer, request as forwardRequest } from "node:http";
import { networkInterfaces } from "node:os";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const mobile = fileURLToPath(new URL("./", import.meta.url));
const mode = process.argv[2];
const address = process.argv[3];
const lan = mode === "lan";
const children = new Set();
const webPort = Number(process.env.DORSE_LOCAL_WEB_PORT ?? 3000);
const metroPort = Number(process.env.DORSE_LOCAL_METRO_PORT ?? 8081);
const relayPort = 3005;
let relay;
let stopping = false;

function stop(code) {
  if (stopping) return;
  stopping = true;
  relay?.close();
  relay?.closeAllConnections();
  for (const child of children) {
    try { process.kill(-child.pid, "SIGTERM"); } catch { /* A finished command needs no signal. */ }
  }
  process.exitCode = code;
}

function start(command, args, cwd, env) {
  const child = spawn(command, args, { cwd, env, stdio: "inherit", detached: true });
  children.add(child);
  child.on("exit", (code) => { children.delete(child); stop(code ?? 1); });
  child.on("error", () => { children.delete(child); stop(1); });
}

function openRelay() {
  const headersToDrop = ["connection", "keep-alive", "proxy-connection", "te", "trailer", "transfer-encoding", "upgrade"];
  relay = createServer((incoming, outgoing) => {
    const headers = { ...incoming.headers };
    for (const name of headersToDrop) delete headers[name];
    headers["x-dorse-client-ip"] = incoming.socket.remoteAddress;
    const upstream = forwardRequest({
      host: "127.0.0.1", port: webPort, path: incoming.url, method: incoming.method, headers,
    }, (response) => {
      const downstreamHeaders = { ...response.headers };
      for (const name of headersToDrop) delete downstreamHeaders[name];
      outgoing.writeHead(response.statusCode ?? 502, downstreamHeaders);
      response.pipe(outgoing);
    });
    upstream.on("error", () => {
      if (!outgoing.headersSent) outgoing.writeHead(502).end();
      else outgoing.destroy();
    });
    outgoing.on("close", () => upstream.destroy());
    incoming.pipe(upstream);
  });
  return new Promise((resolve, reject) => relay
    .once("error", reject).listen(relayPort, address, resolve));
}

async function main() {
  if (mode !== "android" && !lan) throw new Error("Yerel mobil çalışma modu geçersiz.");
  if (lan && !Object.values(networkInterfaces()).flat().some((entry) =>
    entry?.family === "IPv4" && !entry.internal && entry.address === address)) {
    throw new Error("Kullanım: npm run mobile:lan -- <bilgisayarın yerel IPv4 adresi>");
  }
  process.loadEnvFile(fileURLToPath(new URL("./.env.local", import.meta.url)));
  if (!process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.startsWith("sb_publishable_")) {
    throw new Error("Önce npm run web:setup komutunu çalıştırın.");
  }
  for (const port of [webPort, metroPort, relayPort]) {
    if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error("Yerel port numarası geçersiz.");
  }
  const env = { ...process.env, EXPO_OFFLINE: "1", EXPO_NO_TELEMETRY: "1",
    EXPO_PUBLIC_DORSE_API_URL: "http://10.0.2.2:" + webPort };
  const webEnv = lan ? { ...process.env, DORSE_TRUSTED_IP_HEADER: "x-dorse-client-ip" } : process.env;
  if (lan) {
    const supabase = new URL(env.EXPO_PUBLIC_SUPABASE_URL);
    supabase.hostname = address;
    env.EXPO_PUBLIC_SUPABASE_URL = supabase.origin;
    env.EXPO_PUBLIC_DORSE_API_URL = "http://" + address + ":" + relayPort;
    env.EXPO_PACKAGER_PROXY_URL = "http://" + address + ":" + metroPort;
    await openRelay();
  }
  const site = "http://127.0.0.1:" + webPort + "/";
  const existing = await fetch(site, { signal: AbortSignal.timeout(2000) }).catch(() => null);
  if (existing) {
    if (lan || !existing.ok || !(await existing.text()).includes("<title>Dorse Takip · Nova Treyler</title>")) {
      await existing.body?.cancel().catch(() => {});
      throw new Error("Web portu kullanımda. LAN için mevcut web geliştirme sunucusunu kapatın.");
    }
    console.log("Çalışan Dorse Takip web sunucusu kullanılıyor.");
  } else {
    start("npm", ["run", "dev", "-w", "web", "--", "--port", String(webPort)], root, webEnv);
    const deadline = Date.now() + 30000;
    while (!stopping && Date.now() < deadline) {
      const response = await fetch(site, { signal: AbortSignal.timeout(4000) }).catch(() => null);
      if (response?.ok) {
        await response.body?.cancel();
        break;
      }
      await delay(350);
    }
    if (stopping) return;
    if (Date.now() >= deadline) throw new Error("Yerel web sunucusu 30 saniyede açılmadı.");
  }
  start("npm", ["exec", "--offline", "--", "expo", "start", "--go", "--port", String(metroPort),
    ...(lan ? ["--lan"] : ["--localhost", "--android"])], mobile, env);
}

process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));
try {
  await main();
} catch (error) {
  console.error(error.code === "ENOENT" ? "Önce npm run web:setup komutunu çalıştırın." : error.message);
  stop(1);
}
