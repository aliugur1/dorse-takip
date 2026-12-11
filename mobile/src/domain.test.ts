import { strict as assert } from "node:assert";
import { test } from "node:test";
import {
  availableCommand, canReportWeldError, commandRecovery, commandIntent, issueLabel, pairingCode, roles, workQueue,
  type Member, type Order,
} from "./domain.ts";

const member: Member = { id: "worker", atolye_id: "workshop", ad: "Demo Personeli", rol: "usta", uzmanlik: "pres_lazer", aktif: true };
const order: Order = {
  id: "order", no: 42, tip: "damperli", dingil: 3, boy: 9.5, durum: "siparis_alindi", istasyon: "pres_lazer",
  bekleyen_uzmanlik: "pres_lazer", musteri_asama: "siparis_alindi", montaj_isi_var: true, surum: 0,
  acilis_tarihi: "2026-12-10", teslim_tarihi: null, is_kaydi: [],
};
const now = "2026-12-10T09:00:00Z";
const running: Order = { ...order, id: "running", durum: "pres_lazerde", surum: 1,
  is_kaydi: [{ id: "job", istasyon: "pres_lazer", uye_id: member.id, baslangic: now, bitis: null }] };

test("six mobile roles and formatted Crockford codes", () => {
  assert.equal(roles.length, 6);
  assert.equal(pairingCode(" 7m4p - 9k2h "), "7M4P9K2H");
  assert.equal(pairingCode("XOI-invalid"), null);
});

test("queue groups current work and uses shared rules for buttons", () => {
  assert.deepEqual(workQueue([order, running], member), { running: [running], waiting: [order] });
  assert.deepEqual(availableCommand(order, member, now), { tur: "ise_basla", nextStation: "pres_lazer" });
  assert.deepEqual(availableCommand(running, member, now), { tur: "isi_bitir", nextStation: "kaynak" });
  const colleague = { ...member, id: "colleague" };
  assert.equal(availableCommand(running, colleague, now), null);

  const weld = { ...member, uzmanlik: "kaynak" } as const;
  const later: Order = { ...order, durum: "kaynakta", istasyon: "kaynak", bekleyen_uzmanlik: "kaynak", musteri_asama: "kaynakta" };
  assert.deepEqual(workQueue([order, later], weld), { running: [], waiting: [later] });
  assert.deepEqual(availableCommand(later, weld, now), { tur: "ise_basla", nextStation: "kaynak" });
  const quality = { ...member, rol: "kontrolcu", uzmanlik: null } as const;
  const inspection: Order = { ...later, durum: "son_kontrolde", istasyon: "son_kontrol", bekleyen_uzmanlik: null };
  assert.deepEqual(workQueue([later, inspection], quality), { running: [], waiting: [inspection] });
  assert.deepEqual(availableCommand(inspection, quality, now), { tur: "ise_basla", nextStation: "son_kontrol" });
  const inspectionOpen: Order = { ...inspection, is_kaydi: [{ ...running.is_kaydi[0], istasyon: "son_kontrol" }] };
  assert.deepEqual(availableCommand(inspectionOpen, quality, now), { tur: "kontrol_sonucu_gir", nextStation: null });
  assert.equal(availableCommand(inspectionOpen, { ...quality, id: "colleague" }, now), null);
  const repair: Order = { ...later, durum: "kaynak_tamirinde", istasyon: "kaynak_tamiri",
    is_kaydi: [{ ...running.is_kaydi[0], istasyon: "kaynak_tamiri" }] };
  assert.deepEqual(availableCommand(repair, weld, now), { tur: "tamiri_bitir", nextStation: "boya" });
  const paint: Order = { ...later, durum: "boyada", istasyon: "boya", bekleyen_uzmanlik: "boya" };
  const painter: Member = { ...member, uzmanlik: "boya" };
  assert.equal(canReportWeldError(paint, painter, now), true);
  assert.equal(canReportWeldError({ ...paint, is_kaydi: [{ ...running.is_kaydi[0], istasyon: "boya" }] }, painter, now), false);
});

test("uncertain command retries keep the original intent and known conflicts reload", () => {
  let ids = 0;
  const initial = commandIntent(order, 7, { tur: "ise_basla" }, () => String(++ids));
  for (const status of [0, 429, 502]) {
    const response = commandRecovery(initial, { status });
    assert.equal(response.action, "retry");
    assert.equal(response.pending, initial);
    assert.deepEqual(response.pending, {
      siparis_id: order.id, tur: "ise_basla", istek_id: "1", demo_nesli: 7, surum: 0,
    });
  }
  assert.equal(ids, 1);
  const inspection = commandIntent(order, 7, { tur: "kontrol_sonucu_gir", sonuc: "kaynak", aciklama: "Dikiş" }, () => "inspection");
  assert.deepEqual(commandRecovery(inspection, { status: 0 }).pending, inspection);
  assert.deepEqual(commandRecovery(initial, { status: 409 }), { action: "reload", pending: undefined });
  assert.deepEqual(commandRecovery(initial, { status: 401 }), { action: "session", pending: undefined });
  assert.equal(issueLabel({ status: 404, code: "eslesme_kodu_gecersiz" }), "Kod geçersiz. Web’den yeni bir kod isteyin.");
  assert.match(issueLabel({ status: 429 }), /bir dakika/i);
});
