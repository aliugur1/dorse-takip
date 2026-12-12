import { createHash, createHmac, randomBytes } from "node:crypto";
import { isIP } from "node:net";
import { DatabaseError } from "pg";
import { atolye, gecis, yeniSiparis, type Olay, type Uye } from "@dorse-takip/kurallar";
import { browserSession, membership, requestSession } from "../../../lib/auth";
import { dbResult, dbRows } from "../../../lib/db";
import { localDay } from "../../../lib/display";
import type { OrderResult, TrackingResult } from "../../../lib/api-types";

type Body = Record<string, unknown>;
const alphabet = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
// Each byte contributes five uniformly distributed random bits.
const randomCode = (length: number) => Array.from(randomBytes(length), (byte) => alphabet[byte & 31]).join("");
const codePattern = (length: number) => new RegExp("^[" + alphabet + "]{" + length + "}$");
const uuid = (value: unknown): value is string =>
  typeof value === "string" && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
const counter = (value: unknown) => typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 2147483647;
const text = (value: unknown, max: number) => typeof value === "string" && value.length <= max ? value.trim() : "";
const normalized = (value: unknown) => text(value, 128).toUpperCase().replace(/[\s-]/g, "");
const pairingHash = (code: string) => createHmac("sha256", process.env.DORSE_PAIRING_SECRET!).update(code).digest();

const noStore = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" };
const reply = (data: unknown, status = 200) => Response.json(data, { status, headers: noStore });
const fail = (status: number, hata: string, mesaj: string) => reply({ hata, mesaj }, status);
const invalid = () => fail(400, "gecersiz_istek", "Alanları kontrol edip tekrar deneyin.");
const unauthorized = () => fail(401, "oturum_yok", "Önce oturum açın.");
const forbidden = () => fail(403, "yetki_yok", "Bu işlem için yetkiniz yok.");
const invalidPair = () => fail(404, "eslesme_kodu_gecersiz", "Kod geçersiz. Web’den yeni bir kod isteyin.");
const invalidTrack = () => fail(404, "takip_kodu_gecersiz", "Bu takip koduna ait sipariş bulunamadı.");
const retry = () => Response.json({ hata: "istek_siniri", mesaj: "Çok fazla deneme. Bir dakika sonra tekrar deneyin." },
  { status: 429, headers: { ...noStore, "Retry-After": "60" } });

async function allowed(operation: "demo" | "takip" | "eslestirme", request: Request, userId?: string) {
  const header = process.env.DORSE_TRUSTED_IP_HEADER;
  const address = header ? request.headers.get(header)?.trim() : "127.0.0.1";
  const ip = address && isIP(address) ? address : null;
  return dbResult<boolean>("select dorse_private.istek_izni($1,$2,$3) as value", operation, ip, userId ?? null);
}

async function track(body: Body) {
  const input = normalized(body.kod);
  const code = input.length === 14 && input.startsWith("TK") ? input.slice(2) : input;
  if (!codePattern(12).test(code)) return invalidTrack();
  const [result] = await dbRows<TrackingResult>("select musteri_asama, kalite_duzeltmesi, hedef_teslim::text from dorse_private.musteri_sorgula($1)",
    [createHash("sha256").update(code).digest()]);
  return result ? reply(result) : invalidTrack();
}

async function openDemo(request: Request) {
  const client = await browserSession(true);
  let { data: { user } } = await client.auth.getUser();
  if (!user) {
    if (!(await allowed("demo", request))) return retry();
    const { data, error } = await client.auth.signInAnonymously();
    if (error?.status === 429) return retry();
    if (error) throw error;
    user = data.user;
  }
  if (!user?.is_anonymous) return forbidden();
  try {
    await dbResult("select dorse_private.demo_ac($1) as value", user.id);
  } catch (error) {
    if (!(error instanceof DatabaseError) || error.message !== "demo_suresi_doldu") throw error;
    if (!(await allowed("demo", request))) return retry();
    const { error: signOutError } = await client.auth.signOut({ scope: "local" });
    if (signOutError) throw signOutError;
    const { data, error: signInError } = await client.auth.signInAnonymously();
    if (signInError?.status === 429) return retry();
    if (signInError || !data.user) throw signInError ?? new Error("Anonymous user unavailable");
    await dbResult("select dorse_private.demo_ac($1) as value", data.user.id);
  }
  return reply({ ok: true });
}

function mobileRole({ rol, uzmanlik = null }: Body) {
  const specializations = Object.values(atolye.istasyonlar).map<unknown>(({ uzmanlik }) => uzmanlik);
  return (rol === "usta" && uzmanlik !== null && specializations.includes(uzmanlik))
    || (rol === "kontrolcu" && uzmanlik === null) ? { rol, uzmanlik } : null;
}

async function pair(body: Body, userId: string) {
  const code = normalized(body.kod);
  if (!codePattern(8).test(code)) return invalidPair();
  const role = mobileRole(body);
  if (!role) return forbidden();
  return reply(await dbResult("select dorse_private.demo_eslestir($1,$2,$3,$4) as value",
    userId, pairingHash(code), role.rol, role.uzmanlik));
}

async function switchRole(body: Body, userId: string) {
  const role = mobileRole(body);
  if (!role) return forbidden();
  if (!counter(body.demo_nesli)) return invalid();
  return reply(await dbResult("select dorse_private.demo_rol_degistir($1,$2,$3,$4) as value",
    userId, body.demo_nesli, role.rol, role.uzmanlik));
}

async function issuePairingCode(userId: string) {
  const code = randomCode(8);
  const result = await dbResult<{ kod_bitis: string }>("select dorse_private.demo_ac($1,$2) as value",
    userId, pairingHash(code));
  return reply({ kod: code.slice(0, 4) + "-" + code.slice(4), kod_bitis: result.kod_bitis });
}

async function rotateTrackingCode(body: Body, userId: string) {
  const { siparis_id, demo_nesli, surum, istek_id } = body;
  if (!uuid(siparis_id) || !uuid(istek_id) || !counter(surum)
    || !(demo_nesli === null || counter(demo_nesli))) return invalid();
  const code = randomCode(12);
  const { yenilendi, ...result } = await dbResult<{ siparis_id: string; surum: number; yenilendi: boolean }>(
    "select dorse_private.takip_kodu_yenile($1,$2,$3,$4,$5,$6) as value",
    userId, siparis_id, demo_nesli, surum, istek_id, createHash("sha256").update(code).digest());
  return reply(yenilendi ? { ...result, takip_kodu: "TK-" + code.match(/.{4}/g)!.join("-") } : result);
}

async function createOrder(body: Body, userId: string) {
  if (!uuid(body.istek_id) || !(body.demo_nesli === null || counter(body.demo_nesli))) return invalid();
  const existingId = body.musteri_id;
  const name = text(body.musteri_ad, 200);
  const phone = text(body.telefon, 80);
  const email = text(body.eposta, 254);
  if (existingId != null ? !uuid(existingId) || name || phone || email : !name) return invalid();
  if (email && !/^[^\s@]+@[^\s@]+$/.test(email)) return invalid();

  const today = localDay();
  const draft = {
    musteriId: existingId ?? name,
    tip: body.tip,
    dingil: body.dingil,
    boy: body.boy,
    renk: text(body.renk, 100),
    opsiyonlar: body.opsiyonlar,
    hedefTeslim: body.hedef_teslim,
  };
  let result = yeniSiparis(draft, today);
  // Postgres checks the actual opening day after resolving idempotent retries.
  if (!result.ok && result.neden === "hedef_teslim_acilistan_once" && typeof draft.hedefTeslim === "string") {
    result = yeniSiparis(draft, draft.hedefTeslim);
  }
  if (!result.ok) return fail(400, result.neden, "Sipariş alanlarını kontrol edin.");
  const order = result.siparis;
  const saved = await dbResult<OrderResult>(
    "select dorse_private.siparis_ac($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) as value",
    userId, body.demo_nesli, body.istek_id, order.tip, order.dingil, order.boy, order.renk,
    [...order.opsiyonlar].sort(), order.hedefTeslim, existingId ?? null, name || null, phone || null, email || null);
  return reply(saved, saved.takip_kodu ? 201 : 200);
}

type Session = NonNullable<Awaited<ReturnType<typeof requestSession>>>;
type Member = NonNullable<Awaited<ReturnType<typeof membership>>>;

async function command(body: Body, { client, user }: Session & { user: NonNullable<Session["user"]> }, member: Member) {
  const { siparis_id, istek_id, surum, demo_nesli, tur, sonuc } = body;
  if (!uuid(siparis_id) || !uuid(istek_id) || !counter(surum)
    || !(demo_nesli === null || counter(demo_nesli))) return invalid();

  const zaman = new Date().toISOString();
  const aciklama = text(body.aciklama, 1000);
  if (aciklama.includes("\0") || /[\uD800-\uDFFF]/u.test(aciklama)) return invalid();
  let event: Olay;
  switch (tur) {
    case "ise_basla": case "isi_bitir": case "tamiri_bitir":
      event = { tur, zaman };
      break;
    case "kaynak_hatasi_bildir":
      if (!aciklama) return fail(400, "aciklama_zorunlu", "Hata açıklaması girin.");
      event = { tur, zaman, aciklama };
      break;
    case "kontrol_sonucu_gir":
      if (sonuc !== "hata_yok" && sonuc !== "kaynak" && sonuc !== "boya" && sonuc !== "montaj") return invalid();
      if (sonuc !== "hata_yok" && !aciklama) return fail(400, "aciklama_zorunlu", "Hata açıklaması girin.");
      event = { tur, zaman, sonuc, aciklama: sonuc === "hata_yok" ? undefined : aciklama };
      break;
    case "teslim_et":
      event = { tur, zaman, teslimTarihi: localDay(zaman) };
      break;
    default:
      return invalid();
  }

  const { data: order, error } = await client.from("siparis").select("*").eq("id", siparis_id).maybeSingle();
  if (error) throw error;
  const intent = event.tur === "kontrol_sonucu_gir" ? { sonuc: event.sonuc, aciklama: event.aciklama }
    : event.tur === "kaynak_hatasi_bildir" ? { aciklama: event.aciklama } : {};
  const apply = (openId: string | null, ok: boolean) => dbResult(
    "select dorse_private.komut_uygula($1,$2,$3,$4,$5,$6,$7,$8) as value",
    user.id, siparis_id, demo_nesli, surum, openId, istek_id, event.tur, { ...intent, ok });

  if (!order || order.surum !== surum) return reply(await apply(null, false));
  const { data: job, error: jobError } = await client.from("is_kaydi").select("*")
    .eq("siparis_id", siparis_id).is("bitis", null).maybeSingle();
  if (jobError) throw jobError;

  const identity = { id: member.id, atolyeId: member.atolye_id, aktif: member.aktif };
  const worker: Uye = member.rol === "usta"
    ? { ...identity, rol: member.rol, uzmanlik: member.uzmanlik! }
    : { ...identity, rol: member.rol };
  const change = gecis({
    id: order.id, atolyeId: order.atolye_id, durum: order.durum, montajIsiVar: order.montaj_isi_var,
    musteriAsama: order.musteri_asama, teslimTarihi: order.teslim_tarihi,
  }, job && {
    id: job.id, atolyeId: job.atolye_id, siparisId: job.siparis_id,
    istasyon: job.istasyon, uyeId: job.uye_id, bitis: job.bitis,
  }, worker, event);
  try {
    return reply(await apply(job?.id ?? null, change.ok));
  } catch (cause) {
    if (!change.ok && cause instanceof DatabaseError && cause.message === "olay_gecersiz") {
      return fail(409, change.neden, "İşin güncel durumunu kontrol edin.");
    }
    throw cause;
  }
}

function databaseFailure(error: DatabaseError) {
  if (error.code === "23503") return fail(400, "musteri_gecersiz", "Geçerli bir müşteri seçin.");
  if (error.code === "23514") {
    return fail(400, "siparis_gecersiz", "Sipariş alanlarını ve hedef teslim tarihini kontrol edin.");
  }
  if (error.code !== "P0001") return null;
  switch (error.message) {
    case "yetki_yok": case "is_baska_uyede": case "demo_suresi_doldu": return forbidden();
    case "eslesme_kodu_gecersiz": return invalidPair();
    case "uye_zaten_var": return fail(409, error.message, "Bu oturum zaten bir demoya bağlı.");
    case "surum_uyusmuyor": case "demo_nesli_uyusmuyor": case "acik_is_uyusmuyor": case "acik_is_var":
    case "acik_is_yok": case "istek_id_cakismasi": case "siparis_bulunamadi":
      return fail(409, error.message, "Güncel durumu yükleyip tekrar deneyin.");
    case "aciklama_zorunlu": return fail(400, error.message, "Hata açıklaması girin.");
    case "olay_gecersiz": case "siparis_gecersiz": case "musteri_secimi_gecersiz": return invalid();
    default: return null;
  }
}

async function readBody(request: Request): Promise<Body | null> {
  const maxBytes = 8192;
  const reader = request.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let json = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        return null;
      }
      json += decoder.decode(value, { stream: true });
    }
    const body: unknown = JSON.parse(json + decoder.decode());
    return body && typeof body === "object" && !Array.isArray(body) ? body as Body : null;
  } catch {
    await reader.cancel().catch(() => {});
    return null;
  } finally {
    reader.releaseLock();
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ islem: string }> }) {
  const { islem } = await params;
  const origin = request.headers.get("origin");
  const url = new URL(request.url);
  const hasBearer = request.headers.has("authorization");
  const expectedOrigin = process.env.DORSE_WEB_ORIGIN ?? url.protocol + "//" + (request.headers.get("host") ?? url.host);
  if (origin && origin !== expectedOrigin && !hasBearer) return forbidden();
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") return invalid();

  try {
    if (islem === "takip") {
      if (!(await allowed("takip", request))) return retry();
      const body = await readBody(request);
      return body ? await track(body) : invalidTrack();
    }
    if (!["demo", "telefon", "eslestirme", "rol", "komut", "siparis", "takip-yenile", "demo-sifirla"].includes(islem)) {
      return fail(404, "islem_bulunamadi", "İşlem bulunamadı.");
    }
    if (islem === "demo") return !hasBearer && await readBody(request) ? await openDemo(request) : invalid();

    const session = await requestSession(request);
    if (islem === "eslestirme") {
      if (!(await allowed("eslestirme", request, session?.user?.id))) return retry();
      if (!session?.user) return unauthorized();
      if (!session.user.is_anonymous) return forbidden();
      const body = await readBody(request);
      return body ? await pair(body, session.user.id) : invalidPair();
    }

    if (!session?.user) return unauthorized();
    const member = await membership(session.client, session.user);
    if (!member) return forbidden();
    const body = await readBody(request);
    if (!body) return invalid();
    if (islem === "komut") return await command(body, { ...session, user: session.user }, member);
    if (islem === "rol") return session.user.is_anonymous && member.rol !== "patron"
      ? await switchRole(body, session.user.id) : forbidden();
    if (member.rol !== "patron") return forbidden();
    if (islem === "demo-sifirla") {
      if (!session.user.is_anonymous) return forbidden();
      if (!uuid(body.istek_id) || !counter(body.demo_nesli)) return invalid();
      return reply(await dbResult("select dorse_private.demo_sifirla($1,$2,$3) as value",
        session.user.id, body.demo_nesli, body.istek_id));
    }
    if (islem === "takip-yenile") return await rotateTrackingCode(body, session.user.id);
    return islem === "telefon" ? await issuePairingCode(session.user.id) : await createOrder(body, session.user.id);
  } catch (error) {
    const known = error instanceof DatabaseError ? databaseFailure(error) : null;
    if (known) return known;
    // Keep request bodies, codes, headers and database error details out of logs.
    console.error("Dorse API işlemi tamamlanamadı.", error instanceof Error ? error.name : "Data API");
    return fail(500, "sunucu_hatasi", "İşlem tamamlanamadı. Tekrar deneyin.");
  }
}
