import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { test } from "node:test";
import { Client } from "pg";
import { gecis } from "../../packages/kurallar/index.ts";
import type { GecisSiparisi, IsKaydi, Uye } from "../../packages/kurallar/gecis.ts";

const url = process.env.DORSE_TEST_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(new URL(url).hostname), "Use a local database");
const sha256 = (value: string) => createHash("sha256").update(value).digest();
const session = () => new Client({ connectionString: url, statement_timeout: 8_000 });

async function result<T>(db: Client, sql: string, ...params: unknown[]): Promise<T> {
  return (await db.query<{ value: T }>(sql, params)).rows[0]?.value;
}

function reject(db: Client, code: string, sql: string, ...params: unknown[]) {
  return assert.rejects(db.query(sql, params), { code });
}

function businessReject(db: Client, message: string, sql: string, ...params: unknown[]) {
  return assert.rejects(db.query(sql, params), { code: "P0001", message });
}

const demo = "select dorse_private.demo_ac($1, $2) as value";
const pair = "select dorse_private.demo_eslestir($1, $2, $3, $4) as value";
const createOrder = `select dorse_private.siparis_ac(
  $1, $2, $3, 'damperli', $4, 9.5, 'Kırmızı', array['hidrolik_silindir'],
  p_musteri_id => $5, p_musteri_ad => $6
) as value`;
const command = "select dorse_private.komut_uygula($1,$2,$3,$4,$5,$6,$7,$8) as value";
const track = "select * from dorse_private.musteri_sorgula($1)";

type Demo = { atolye_id: string; uye_id: string; demo_nesli: number };
type Order = { siparis_id: string; no: number; surum: number; takip_kodu?: string };

test("local Supabase database", async t => {
  const admin = session();
  const server = session();
  const client = session();
  const userIds = Array.from({ length: 10 }, () => randomUUID());
  const [boss, otherBoss, press, secondPress, weld, inspector, stranger, permanent, expiredBoss, painter] = userIds;

  let fixturesCreated = false;
  t.after(async () => {
    try {
      if (!fixturesCreated) return;
      await admin.query(`delete from dorse_private.demo_eslesme where atolye_id in (
        select atolye_id from public.uye where user_id = any($1::uuid[]))`, [userIds]);
      for (const table of ["dorse_private.takip_anahtari", "public.is_kaydi", "public.hata_kaydi", "public.olay", "public.siparis", "public.musteri"]) {
        await admin.query(`delete from ${table} where atolye_id in (
          select atolye_id from public.uye where user_id = any($1::uuid[]))`, [userIds]);
      }
      await admin.query(`with deleted as (delete from public.uye where user_id = any($1::uuid[]) returning atolye_id)
        delete from public.atolye where id in (select atolye_id from deleted)`, [userIds]);
      await admin.query("delete from auth.users where id = any($1::uuid[])", [userIds]);
    } finally {
      await admin.query("revoke set option for dorse_server from current_user").catch(() => {});
      await Promise.all([admin.end(), server.end(), client.end()]);
    }
  });

  await Promise.all([admin.connect(), server.connect(), client.connect()]);
  // Hosted-style postgres is not a superuser: it must grant itself SET before switching roles.
  await admin.query("grant dorse_server to current_user with set true, inherit false");
  await server.query("set role dorse_server");
  await admin.query("insert into auth.users (id, is_anonymous) select user_id, user_id <> $2 from unnest($1::uuid[]) user_id", [userIds, permanent]);

  fixturesCreated = true;

  const workshop = await result<Demo>(server, demo, boss, null);
  const other = await result<Demo>(server, demo, otherBoss, null);
  const expired = await result<Demo>(server, demo, expiredBoss, null);
  const id = workshop.atolye_id;
  const foreignId = other.atolye_id;

  async function login(userId?: string) {
    await client.query(userId ? "set role authenticated" : "set role anon");
    await client.query("select set_config('request.jwt.claims', $1, false)", [JSON.stringify(userId ? { sub: userId } : {})]);
  }

  async function enroll(userId: string, role: "usta" | "kontrolcu", expertise: string | null) {
    const code = sha256(randomUUID());
    await result(server, demo, boss, code);
    return result<Demo>(server, pair, userId, code, role, expertise);
  }

  const pressMember = await enroll(press, "usta", "pres_lazer");
  await enroll(secondPress, "usta", "pres_lazer");
  await enroll(weld, "usta", "kaynak");
  await enroll(inspector, "kontrolcu", null);
  const paintMember = await enroll(painter, "usta", "boya");

  const request = randomUUID();
  const order = await result<Order>(server, createOrder, boss, 0, request, 3, null, "Yerel Müşteri");
  const orderId = order.siparis_id;
  const orderCode = order.takip_kodu;
  assert.match(orderCode ?? "", /^TK-(?:[0-9A-HJKMNP-TV-Z]{4}-){2}[0-9A-HJKMNP-TV-Z]{4}$/);
  const orderDigest = sha256(orderCode!.slice(3).replaceAll("-", ""));
  const foreignCustomer = await result<string>(admin, "select id as value from public.musteri where atolye_id = $1", foreignId);
  const member: Uye = { id: pressMember.uye_id, atolyeId: id, rol: "usta", uzmanlik: "pres_lazer", aktif: true };
  const initial: GecisSiparisi = { id: orderId, atolyeId: id, durum: "siparis_alindi", montajIsiVar: true, musteriAsama: "siparis_alindi", teslimTarihi: null };
  const start = gecis(initial, null, member, { tur: "ise_basla", zaman: new Date().toISOString() });
  assert.equal(start.ok, true);

  await t.test("creates atomically and replays without returning the tracking code", async () => {
    const replay = await result<Order>(server, createOrder, boss, 0, request, 3, null, "Yerel Müşteri");
    assert.deepEqual(replay, { siparis_id: orderId, no: order.no, surum: 0 });
    await businessReject(server, "istek_id_cakismasi", createOrder, boss, 0, request, 3, null, "Başka müşteri");
    await reject(server, "23503", createOrder, boss, 0, randomUUID(), 3, foreignCustomer, null);
    await reject(server, "23514", `select dorse_private.siparis_ac($1, 0, $2, 'damperli', 3, 14, 'Kırmızı',
      array['hidrolik_silindir'], p_musteri_ad => 'Geri alınacak müşteri')`, boss, randomUUID());
    assert.equal(await result<boolean>(admin, "select exists(select 1 from public.musteri where atolye_id = $1 and ad = 'Geri alınacak müşteri') as value", id), false);
    const ownCustomer = await result<string>(admin, "select musteri_id as value from public.siparis where id = $1", orderId);
    const second = await result<Order>(server, createOrder, boss, 0, randomUUID(), 3, ownCustomer, null);
    assert.notEqual(second.no, order.no);
    await reject(admin, "23503", "insert into public.is_kaydi(atolye_id,siparis_id,istasyon,uye_id,baslangic) values($1,$2,'pres_lazer',$3,now())", foreignId, orderId, other.uye_id);
    await reject(admin, "23503", "insert into public.is_kaydi(atolye_id,siparis_id,istasyon,uye_id,baslangic) values($1,$2,'pres_lazer',$3,now())", id, orderId, other.uye_id);
  });

  await t.test("limits pairing to one anonymous mobile membership and the current code", async () => {
    const previous = sha256(randomUUID());
    const code = sha256(randomUUID());
    await result(server, demo, boss, previous);
    await result(server, demo, boss, code);
    await businessReject(server, "eslesme_kodu_gecersiz", pair, stranger, previous, "usta", "pres_lazer");
    await businessReject(server, "yetki_yok", pair, stranger, code, "patron", null);
    await businessReject(server, "yetki_yok", pair, permanent, code, "usta", "pres_lazer");
    await businessReject(server, "uye_zaten_var", pair, press, code, "usta", "pres_lazer");
    await result(server, pair, stranger, code, "usta", "pres_lazer");
    await businessReject(server, "eslesme_kodu_gecersiz", pair, stranger, code, "usta", "pres_lazer");
    await businessReject(server, "yetki_yok", demo, permanent, null);
    const expiredCode = sha256(randomUUID());
    await result(server, demo, boss, expiredCode);
    await admin.query("update dorse_private.demo_eslesme set bitis = now() - interval '1 second' where atolye_id = $1", [id]);
    await businessReject(server, "eslesme_kodu_gecersiz", pair, press, expiredCode, "usta", "pres_lazer");
  });

  await t.test("enforces tenant, role and client privileges", async () => {
    const tables = ["atolye", "uye", "musteri", "siparis", "is_kaydi", "hata_kaydi", "olay"];
    await login();
    for (const table of tables) await reject(client, "42501", `select * from public.${table}`);
    await login(boss);
    assert.deepEqual((await client.query("select id from public.atolye")).rows, [{ id }]);
    assert.equal((await client.query("select id from public.uye where id = $1", [pressMember.uye_id])).rowCount, 1);
    assert.equal((await client.query("select id from public.uye where id = $1", [other.uye_id])).rowCount, 0);
    assert.ok((await client.query("select id from public.musteri where atolye_id = $1", [id])).rowCount);
    assert.equal((await client.query("select id from public.musteri where atolye_id = $1", [foreignId])).rowCount, 0);
    for (const table of tables) await reject(client, "42501", `delete from public.${table}`);
    await reject(client, "42501", "insert into public.atolye default values");
    await reject(client, "42501", "update public.siparis set surum = 99");
    await reject(client, "42501", "select nextval('public.siparis_no_seq')");
    await login(otherBoss);
    assert.equal((await client.query("select * from public.siparis where id = $1", [orderId])).rowCount, 0);
    await login(press);
    assert.deepEqual((await client.query("select id from public.uye")).rows, [{ id: pressMember.uye_id }]);
    assert.equal((await client.query("select * from public.siparis where id = $1", [orderId])).rowCount, 1);
    for (const table of ["musteri", "olay"]) assert.equal((await client.query(`select * from public.${table}`)).rowCount, 0);
    for (const table of ["takip_anahtari", "demo_eslesme", "oturum_uyesi", "istek_sayaci"]) await reject(client, "42501", `select * from dorse_private.${table}`);
    await reject(client, "42501", demo, boss, null);
    await reject(server, "42501", "select * from public.siparis");
    await reject(server, "42501", "select * from dorse_private.takip_anahtari");
    await reject(server, "42501", "select dorse_private.kilitli_uye($1)", boss);
    const exposed = await result<boolean>(admin, `select exists (
      select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'dorse_private' and (has_function_privilege('anon', p.oid, 'EXECUTE')
        or has_function_privilege('authenticated', p.oid, 'EXECUTE'))
    ) as value`);
    assert.equal(exposed, false);
  });

  await t.test("rejects expired, inactive and mismatched sessions and stale generations", async () => {
    const expiredOrder = await result<Order>(server, createOrder, expiredBoss, 0, randomUUID(), 3, null, "Süresi dolacak");
    const expiredDigest = sha256(expiredOrder.takip_kodu!.slice(3).replaceAll("-", ""));
    await admin.query("update public.atolye set demo_bitis = now() - interval '1 second' where id = $1", [expired.atolye_id]);
    await login(expiredBoss);
    for (const table of ["atolye", "uye", "siparis"]) assert.equal((await client.query(`select * from public.${table}`)).rowCount, 0);
    await businessReject(server, "demo_suresi_doldu", demo, expiredBoss, null);
    assert.equal((await server.query(track, [expiredDigest])).rowCount, 0);
    assert.equal((await server.query(track, [sha256("unknown")])).rowCount, 0);
    await login(press);
    await admin.query("update public.uye set aktif = false where user_id = $1", [press]);
    assert.equal((await client.query("select * from public.siparis")).rowCount, 0);
    await businessReject(server, "yetki_yok", command, press, orderId, 0, 0, null, randomUUID(), "ise_basla", start);
    await admin.query("update public.uye set aktif = true where user_id = $1", [press]);
    await admin.query("update auth.users set is_anonymous = false where id = $1", [press]);
    assert.equal((await client.query("select * from public.siparis")).rowCount, 0);
    await admin.query("update auth.users set is_anonymous = true where id = $1", [press]);
    await businessReject(server, "demo_nesli_uyusmuyor", command, press, orderId, 1, 0, null, randomUUID(), "ise_basla", start);
  });

  const startRequest = randomUUID();
  await t.test("serializes starts on two sessions and rejects stale writes", async () => {
    for (const actor of [boss, weld, inspector]) {
      await businessReject(server, "yetki_yok", command, actor, orderId, 0, 0, null, randomUUID(), "ise_basla", start);
    }
    await businessReject(server, "siparis_bulunamadi", command, otherBoss, orderId, 0, 0, null, randomUUID(), "ise_basla", start);
    const rival = session();
    await rival.connect();
    try {
      await rival.query("set role dorse_server");
      const rivalPid = await result<number>(rival, "select pg_backend_pid() as value");
      await server.query("begin");
      try {
        assert.deepEqual(await result(server, command, press, orderId, 0, 0, null, startRequest, "ise_basla", start), { siparis_id: orderId, surum: 1 });
        const competingStart = rival.query(command, [secondPress, orderId, 0, 0, null, randomUUID(), "ise_basla", start]);
        void competingStart.catch(() => {});
        let blocked = false;
        try {
          for (let attempt = 0; attempt < 80 && !blocked; attempt++) {
            blocked = await result<boolean>(admin, "select cardinality(pg_blocking_pids($1)) > 0 as value", rivalPid);
            if (!blocked) await delay(25);
          }
        } finally {
          await server.query("commit");
        }
        assert.equal(blocked, true, "the second connection must wait before the first commits");
        await assert.rejects(competingStart, { code: "P0001", message: "surum_uyusmuyor" });
      } finally {
        await server.query("rollback");
      }
    } finally {
      await rival.end();
    }
  });

  await t.test("replays the original result and moves the order into the welding queue", async () => {
    assert.deepEqual(await result(server, command, press, orderId, 0, 0, null, startRequest, "ise_basla", null), { siparis_id: orderId, surum: 1 });
    await businessReject(server, "istek_id_cakismasi", command, secondPress, orderId, 0, 0, null, startRequest, "ise_basla", start);
    await businessReject(server, "istek_id_cakismasi", command, press, orderId, 0, 0, null, startRequest, "isi_bitir", start);
    const jobs = (await admin.query<{ id: string; istasyon: IsKaydi["istasyon"] }>("select id, istasyon from public.is_kaydi where siparis_id = $1 and bitis is null", [orderId])).rows;
    assert.equal(jobs.length, 1);
    const job: IsKaydi = { ...jobs[0], atolyeId: id, siparisId: orderId, uyeId: member.id, bitis: null };
    await reject(admin, "23505", "insert into public.is_kaydi(atolye_id,siparis_id,istasyon,uye_id,baslangic) values($1,$2,'pres_lazer',$3,now())", id, orderId, member.id);
    const finish = gecis({ ...initial, durum: "pres_lazerde", musteriAsama: "pres_lazerde" }, job, member, { tur: "isi_bitir", zaman: new Date().toISOString() });
    assert.equal(finish.ok, true);
    await businessReject(server, "acik_is_uyusmuyor", command, press, orderId, 0, 1, null, randomUUID(), "isi_bitir", finish);
    await businessReject(server, "is_baska_uyede", command, secondPress, orderId, 0, 1, job.id, randomUUID(), "isi_bitir", finish);
    await login(press);
    assert.equal((await client.query("select id from public.is_kaydi where id = $1", [job.id])).rowCount, 1);
    await result(server, command, press, orderId, 0, 1, job.id, randomUUID(), "isi_bitir", finish);
    assert.deepEqual((await server.query(track, [orderDigest])).rows, [{ musteri_asama: "kaynakta", kalite_duzeltmesi: false, hedef_teslim: null }]);
    assert.equal((await client.query("select * from public.siparis where id = $1", [orderId])).rowCount, 0);
    assert.equal((await client.query("select * from public.is_kaydi where id = $1", [job.id])).rowCount, 0);
    await login(weld);
    assert.equal((await client.query("select * from public.siparis where id = $1", [orderId])).rowCount, 1);
    assert.equal((await client.query("select * from public.is_kaydi where id = $1", [job.id])).rowCount, 0);
  });

  await t.test("derives transitions and error records from locked database state", async () => {
    const fixture = await result<Order>(server, createOrder, boss, 0, randomUUID(), 3, null, "Kalite testi");
    const target = fixture.siparis_id;
    await admin.query(`update public.siparis set durum = 'boyada', istasyon = 'boya',
      bekleyen_uzmanlik = 'boya', musteri_asama = 'boyada' where id = $1`, [target]);
    const reportId = randomUUID();
    const report = (input: object, request = reportId) =>
      result(server, command, painter, target, 0, 0, null, request, "kaynak_hatasi_bildir", input);
    await assert.rejects(report({ ok: true, aciklama: " \t\n" }), { message: "aciklama_zorunlu" });
    await assert.rejects(report({ ok: true, aciklama: { forged: true } }), { message: "aciklama_zorunlu" });
    const outcome = await report({
      ok: true, aciklama: "  Dikiş açık  ", siparis: { durum: "teslim_edildi", montajIsiVar: false },
    });
    assert.deepEqual(outcome, { siparis_id: target, surum: 1 });
    assert.deepEqual(await report({ ok: false, aciklama: "Dikiş açık" }), outcome);
    await assert.rejects(report({ ok: true, aciklama: "Farklı hata" }), { message: "istek_id_cakismasi" });
    assert.deepEqual((await admin.query(`select durum, montaj_isi_var, musteri_asama from public.siparis where id = $1`, [target])).rows,
      [{ durum: "kaynak_tamirinde", montaj_isi_var: true, musteri_asama: "boyada" }]);
    assert.deepEqual((await admin.query(`select tur, hedef_istasyon, aciklama from public.hata_kaydi where siparis_id = $1`, [target])).rows,
      [{ tur: "kaynak", hedef_istasyon: "kaynak_tamiri", aciklama: "Dikiş açık" }]);
    await businessReject(server, "acik_is_yok", command, weld, target, 0, 1, null, randomUUID(), "tamiri_bitir", { ok: true });
    await result(server, command, weld, target, 0, 1, null, randomUUID(), "ise_basla", { ok: true });
    const job = await result<string>(admin, "select id as value from public.is_kaydi where siparis_id = $1 and bitis is null", target);
    await businessReject(server, "olay_gecersiz", command, weld, target, 0, 2, job, randomUUID(), "isi_bitir", { ok: true });
    await result(server, command, weld, target, 0, 2, job, randomUUID(), "tamiri_bitir", { ok: true });
    assert.equal(await result(admin, "select durum as value from public.siparis where id = $1", target), "boyada");
  });

  await t.test("filters control, repair and child rows by the current queue", async () => {
    await admin.query(`update public.siparis set durum = 'kaynak_tamirinde', istasyon = 'kaynak_tamiri',
      bekleyen_uzmanlik = 'kaynak', musteri_asama = 'boyada' where id = $1`, [orderId]);
    await admin.query(`insert into public.hata_kaydi (atolye_id,siparis_id,tur,hedef_istasyon,aciklama,bildiren_id,tarih)
      values ($1,$2,'kaynak','kaynak_tamiri','İç not',$3,now()), ($1,$2,'boya','boya','Başka hata',$3,now())`, [id, orderId, paintMember.uye_id]);
    assert.deepEqual((await server.query(track, [orderDigest])).rows, [{ musteri_asama: "boyada", kalite_duzeltmesi: true, hedef_teslim: null }]);
    await login(weld);
    assert.deepEqual((await client.query("select tur from public.hata_kaydi where siparis_id = $1", [orderId])).rows, [{ tur: "kaynak" }]);
    await login(painter);
    assert.equal((await client.query("select * from public.hata_kaydi where siparis_id = $1", [orderId])).rowCount, 0);
    await admin.query(`update public.siparis set durum = 'son_kontrolde', istasyon = 'son_kontrol',
      bekleyen_uzmanlik = null, musteri_asama = 'son_kontrolde' where id = $1`, [orderId]);
    await login(inspector);
    assert.equal((await client.query("select * from public.siparis where id = $1", [orderId])).rowCount, 1);
    await login(weld);
    assert.equal((await client.query("select * from public.hata_kaydi where siparis_id = $1", [orderId])).rowCount, 0);
    await login(boss);
    assert.equal((await client.query("select * from public.hata_kaydi where siparis_id = $1", [orderId])).rowCount, 2);
    assert.equal((await client.query("select * from public.olay where siparis_id = $1", [orderId])).rowCount, 3);
  });

  await t.test("reset replaces one workshop's orders and codes exactly once", async () => {
    const reset = "select dorse_private.demo_sifirla($1,$2,$3) as value";
    const pendingCode = sha256(randomUUID());
    const before = await result<Demo & { demo_bitis: string }>(server, demo, boss, pendingCode);
    const members = () => admin.query("select * from public.uye where atolye_id = $1 order by id", [id]);
    const ids = (tenant: string) => admin.query("select id, musteri_id from public.siparis where atolye_id = $1 order by id", [tenant]);
    const original = await ids(id);
    const neighbors = await ids(foreignId);
    const enrolled = await members();
    const resetId = randomUUID();
    await businessReject(server, "yetki_yok", reset, press, 0, resetId);
    await businessReject(server, "istek_id_cakismasi", reset, boss, 0, request);
    assert.deepEqual(await result(server, reset, boss, 0, resetId), { demo_nesli: 1 });
    assert.deepEqual(await result(server, reset, boss, 0, resetId), { demo_nesli: 1 });
    await businessReject(server, "istek_id_cakismasi", reset, boss, 1, resetId);
    await businessReject(server, "demo_nesli_uyusmuyor", reset, boss, 0, randomUUID());
    const after = await result<Demo & { demo_bitis: string }>(server, demo, boss, null);
    assert.equal(after.demo_bitis, before.demo_bitis);
    assert.equal(after.demo_nesli, 1);
    assert.deepEqual((await members()).rows, enrolled.rows);
    assert.deepEqual((await ids(foreignId)).rows, neighbors.rows);
    const replacement = await ids(id);
    assert.equal(replacement.rowCount, 1);
    assert.ok(original.rows.every(row => row.id !== replacement.rows[0].id && row.musteri_id !== replacement.rows[0].musteri_id));
    const digest = await result<Buffer>(admin, "select takip_ozeti as value from dorse_private.takip_anahtari where siparis_id = $1", replacement.rows[0].id);
    assert.equal((await server.query(track, [digest])).rowCount, 1);
    assert.equal((await server.query(track, [orderDigest])).rowCount, 0);
    await businessReject(server, "eslesme_kodu_gecersiz", pair, stranger, pendingCode, "usta", "pres_lazer");
    await businessReject(server, "demo_nesli_uyusmuyor", command, press, orderId, 0, 0, null, startRequest, "ise_basla", start);
    await reject(server, "42501", "select dorse_private.demo_verisini_sil($1)", id);
  });
});

test("opening a demo removes expired workshops and only old unassigned anonymous accounts", async () => {
  const db = session();
  await db.connect();
  const [expired, active, opener, newOrphan, oldOrphan, permanent] = Array.from({ length: 6 }, () => randomUUID());
  try {
    await db.query("begin");
    await db.query("grant dorse_server to current_user with set true, inherit false");
    await db.query(`insert into auth.users (id, is_anonymous, created_at)
      select id, id <> $2, now() - case when id = $3 then interval '1 hour' else interval '2 days' end
      from unnest($1::uuid[]) id`, [[expired, active, opener, newOrphan, oldOrphan, permanent], permanent, newOrphan]);
    // Issue pairing codes to provision fixtures without triggering the opening sweep.
    const retired = await result<Demo>(db, demo, expired, sha256(randomUUID()));
    const kept = await result<Demo>(db, demo, active, sha256(randomUUID()));
    const orders = (tenant: string) => db.query("select id from public.siparis where atolye_id = $1", [tenant]);
    const oldOrders = await orders(retired.atolye_id);
    const keptOrders = await orders(kept.atolye_id);
    await db.query("update public.atolye set demo_bitis = now() - interval '1 second' where id = $1", [retired.atolye_id]);
    const real = await result<string>(db, "insert into public.atolye default values returning id as value");
    await db.query("set local role dorse_server");
    const opened = await result<Demo>(db, demo, opener, null);
    await db.query("reset role");
    assert.equal(oldOrders.rowCount, 1);
    assert.equal((await orders(retired.atolye_id)).rowCount, 0);
    assert.equal((await db.query("select id from public.atolye where id = $1", [retired.atolye_id])).rowCount, 0);
    assert.deepEqual((await orders(kept.atolye_id)).rows, keptOrders.rows);
    assert.equal((await db.query("select id from public.atolye where id = $1", [real])).rowCount, 1);
    assert.equal((await orders(opened.atolye_id)).rowCount, 1);
    const ids = [expired, active, opener, newOrphan, oldOrphan, permanent];
    const surviving = await db.query("select id from auth.users where id = any($1::uuid[])", [ids]);
    assert.deepEqual(new Set(surviving.rows.map(row => row.id)), new Set([active, opener, newOrphan, permanent]));
    for (const role of ["anon", "authenticated", "service_role", "dorse_server"]) {
      assert.equal(await result(db, `select has_function_privilege($1,
        'dorse_private.suresi_dolan_demolari_temizle()', 'EXECUTE') as value`, role), role === "dorse_server");
    }
  } finally {
    await db.query("rollback");
    await db.end();
  }
});

test("shared limits apply per IP, per anonymous user and across IPs", async () => {
  const db = session();
  await db.connect();
  try {
    await db.query("begin");
    await db.query("truncate dorse_private.istek_sayaci");
    await db.query("grant dorse_server to current_user with set true, inherit false");
    await db.query("set local role dorse_server");
    // A single statement keeps all attempts inside the same minute.
    const limit = (operation: string, count: number, spread: boolean, userId: string | null = null) =>
      result<number>(db, `select count(*)::int as value from generate_series(1, $2::integer) i
        where dorse_private.istek_izni($1, '192.0.2.1'::inet + case when $3 then i::bigint else 0 end, $4)`,
        operation, count, spread, userId);
    assert.equal(await limit("eslestirme", 6, true, randomUUID()), 5);
    assert.equal(await limit("demo", 11, false), 10);
    assert.equal(await limit("takip", 301, true), 300);
    // One flooding address must not use up the budget shared with everyone else.
    await db.query("reset role");
    await db.query("truncate dorse_private.istek_sayaci");
    await db.query("set local role dorse_server");
    assert.equal(await limit("takip", 400, false), 30);
    assert.equal(await result<boolean>(db, "select dorse_private.istek_izni('takip', '198.51.100.7') as value"), true);
  } finally {
    await db.query("rollback");
    await db.end();
  }
});
