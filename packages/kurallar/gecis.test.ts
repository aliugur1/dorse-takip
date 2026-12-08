import assert from "node:assert/strict";
import test from "node:test";
import { gecis, musteriTakibi } from "./index.ts";
import type { Durum, GecisSiparisi, HataTuru, IsKaydi, Istasyon, MusteriAsama, Olay, Uye } from "./index.ts";

test("Pres-Lazer ustası ilk işi açar", () => {
  const siparis = { id: "s1", atolyeId: "a1", durum: "siparis_alindi",
    montajIsiVar: true, musteriAsama: "siparis_alindi", teslimTarihi: null } as const;
  const uye = { id: "u1", atolyeId: "a1", aktif: true, rol: "usta", uzmanlik: "pres_lazer" } as const;
  const zaman = "2026-12-08T07:00:00Z";
  assert.deepEqual(gecis(siparis, null, uye, { tur: "ise_basla", zaman }), {
    ok: true,
    siparis: { durum: "pres_lazerde", istasyon: "pres_lazer", bekleyenUzmanlik: "pres_lazer",
      montajIsiVar: true, musteriAsama: "pres_lazerde", teslimTarihi: null },
    isKaydi: { islem: "ac", atolyeId: "a1", siparisId: "s1", istasyon: "pres_lazer", uyeId: "u1", baslangic: zaman },
    hataKaydi: null,
  });
});


const zaman = "2026-12-08T07:00:00Z";

const uyeler = {
  presci: { ...uye("p1"), rol: "usta", uzmanlik: "pres_lazer" },
  kaynakci: { ...uye("k1"), rol: "usta", uzmanlik: "kaynak" },
  kumlamaci: { ...uye("t1"), rol: "usta", uzmanlik: "kumlama" },
  boyaci: { ...uye("b1"), rol: "usta", uzmanlik: "boya" },
  montajci: { ...uye("m1"), rol: "usta", uzmanlik: "montaj" },
  kontrolcu: { ...uye("s1"), rol: "kontrolcu" },
  patron: { ...uye("a1"), rol: "patron" },
  musteri: null,
} as const satisfies Record<string, Uye | null>;

const olaylar = [
  { tur: "ise_basla", zaman },
  { tur: "isi_bitir", zaman },
  { tur: "kaynak_hatasi_bildir", aciklama: "Dikiş açık.", zaman },
  { tur: "tamiri_bitir", zaman },
  { tur: "kontrol_sonucu_gir", sonuc: "hata_yok", zaman },
  { tur: "kontrol_sonucu_gir", sonuc: "kaynak", aciklama: "Dikiş açık.", zaman },
  { tur: "kontrol_sonucu_gir", sonuc: "boya", aciklama: "Boya akmış.", zaman },
  { tur: "kontrol_sonucu_gir", sonuc: "montaj", aciklama: "Kapak eğri.", zaman },
  { tur: "teslim_et", teslimTarihi: "2026-12-08", zaman },
] as const satisfies readonly Olay[];

// Sütunlar olaylar dizisindeki sırayı izler. Null, yetkili rol için de ret beklenir.
const tablo = [
  ["siparis_alindi", true, "pres_lazer", "presci", ["pres_lazerde", null, null, null, null, null, null, null, null]],
  ["pres_lazerde", true, "pres_lazer", "presci", ["pres_lazerde", "kaynakta", null, null, null, null, null, null, null]],
  ["kaynakta", true, "kaynak", "kaynakci", ["kaynakta", "kumlamada", null, null, null, null, null, null, null]],
  ["kumlamada", true, "kumlama", "kumlamaci", ["kumlamada", "boyada", null, null, null, null, null, null, null]],
  ["boyada", true, "boya", "boyaci", ["boyada", "montajda", "kaynak_tamirinde", null, null, null, null, null, null]],
  ["boyada", false, "boya", "boyaci", ["boyada", "son_kontrolde", "kaynak_tamirinde", null, null, null, null, null, null]],
  ["kaynak_tamirinde", true, "kaynak_tamiri", "kaynakci", ["kaynak_tamirinde", null, null, "boyada", null, null, null, null, null]],
  ["montajda", true, "montaj", "montajci", ["montajda", "son_kontrolde", null, null, null, null, null, null, null]],
  ["son_kontrolde", false, "son_kontrol", "kontrolcu", ["son_kontrolde", null, null, null, "teslime_hazir", "kaynak_tamirinde", "boyada", "montajda", null]],
  ["teslime_hazir", false, null, "patron", [null, null, null, null, null, null, null, null, "teslim_edildi"]],
  ["teslim_edildi", false, null, "patron", [null, null, null, null, null, null, null, null, null]],
] as const satisfies readonly (readonly [Durum, boolean, Istasyon | null, keyof typeof uyeler, readonly (Durum | null)[]])[];

for (const [durum, montajIsiVar, istasyon, yetkili, hedefler] of tablo) {
  for (const [i, olay] of olaylar.entries()) {
    for (const [rol, aktor] of Object.entries(uyeler)) {
      const hedef = rol === yetkili ? hedefler[i] : null;
      const bitirenOlay = olay.tur === "isi_bitir" || olay.tur === "tamiri_bitir" || olay.tur === "kontrol_sonucu_gir";
      const acikIs = bitirenOlay && istasyon && aktor ? isKaydi(istasyon, aktor.id) : null;
      const etiket = "sonuc" in olay ? olay.sonuc : olay.tur;
      test([durum, montajIsiVar ? "montaj var" : "montaj yok", etiket, rol].join(" / "), () => {
        const sonuc = gecis(siparis(durum, montajIsiVar), acikIs, aktor, olay);
        if (hedef === null) {
          assert.equal(sonuc.ok, false);
        } else {
          assert.equal(sonuc.ok, true);
          assert.equal(sonuc.siparis.durum, hedef);
        }
      });
    }
  }
}

const kapanislar = [
  ["pres_lazerde", "pres_lazer", uyeler.presci, olaylar[1]],
  ["kaynakta", "kaynak", uyeler.kaynakci, olaylar[1]],
  ["kumlamada", "kumlama", uyeler.kumlamaci, olaylar[1]],
  ["boyada", "boya", uyeler.boyaci, olaylar[1]],
  ["montajda", "montaj", uyeler.montajci, olaylar[1]],
  ["kaynak_tamirinde", "kaynak_tamiri", uyeler.kaynakci, olaylar[3]],
  ["son_kontrolde", "son_kontrol", uyeler.kontrolcu, olaylar[4]],
  ["son_kontrolde", "son_kontrol", uyeler.kontrolcu, olaylar[5]],
  ["son_kontrolde", "son_kontrol", uyeler.kontrolcu, olaylar[6]],
  ["son_kontrolde", "son_kontrol", uyeler.kontrolcu, olaylar[7]],
] as const;

for (const [durum, istasyon, aktor, olay] of kapanislar) {
  test(durum + " " + JSON.stringify(olay) + " için açık iş ve sahiplik gerekir", () => {
    const dorse = siparis(durum);
    assert.deepEqual(gecis(dorse, null, aktor, olay), { ok: false, neden: "acik_is_yok" });
    assert.deepEqual(gecis(dorse, { ...isKaydi(istasyon, aktor.id), bitis: zaman }, aktor, olay),
      { ok: false, neden: "acik_is_yok" });
    assert.deepEqual(gecis(dorse, isKaydi(istasyon, "baska_uye"), aktor, olay),
      { ok: false, neden: "is_baska_uyede" });
    assert.deepEqual(gecis(dorse, isKaydi(istasyon, aktor.id), { ...aktor, aktif: false }, olay),
      { ok: false, neden: "uye_pasif" });
  });
}

test("Açık iş yeniden başlatmayı ve açık boya işi kaynak hatası bildirmeyi engeller", () => {
  const boya = siparis("boyada");
  const acikIs = isKaydi("boya", uyeler.boyaci.id);
  assert.deepEqual(gecis(boya, acikIs, uyeler.boyaci, olaylar[0]), { ok: false, neden: "acik_is_var" });
  assert.deepEqual(gecis(boya, acikIs, uyeler.boyaci, olaylar[2]), { ok: false, neden: "acik_is_var" });
  assert.equal(gecis(boya, { ...acikIs, bitis: zaman }, uyeler.boyaci, olaylar[0]).ok, true);
});

test("Pasif üye başlatamaz veya teslim edemez", () => {
  assert.deepEqual(gecis(siparis("siparis_alindi"), null, { ...uyeler.presci, aktif: false }, olaylar[0]),
    { ok: false, neden: "uye_pasif" });
  assert.deepEqual(gecis(siparis("teslime_hazir"), null, { ...uyeler.patron, aktif: false }, olaylar[8]),
    { ok: false, neden: "uye_pasif" });
});

test("Yabancı atölye üyesi ve başka sipariş, atölye veya istasyondaki iş reddedilir", () => {
  const dorse = siparis("kaynakta");
  const acik = isKaydi("kaynak", uyeler.kaynakci.id);
  assert.deepEqual(gecis(dorse, null, { ...uyeler.kaynakci, atolyeId: "a2" }, olaylar[0]),
    { ok: false, neden: "yetki_yok" });
  for (const is of [{ ...acik, siparisId: "s2" }, { ...acik, atolyeId: "a2" }, { ...acik, istasyon: "boya" as const }]) {
    assert.deepEqual(gecis(dorse, is, uyeler.kaynakci, olaylar[1]), { ok: false, neden: "acik_is_uyusmuyor" });
  }
});

for (const tur of ["kaynak", "boya", "montaj"] as const) {
  test("Hatalı kontrolde açıklama zorunludur ve " + tur + " hedefi kaydedilir", () => {
    const dorse = Object.freeze(siparis("son_kontrolde", false));
    const acik = Object.freeze(isKaydi("son_kontrol", uyeler.kontrolcu.id));
    const olay = Object.freeze({ tur: "kontrol_sonucu_gir", sonuc: tur, zaman } as const);
    for (const aciklama of [undefined, " \t\n "]) {
      assert.deepEqual(gecis(dorse, acik, uyeler.kontrolcu, { ...olay, aciklama }),
        { ok: false, neden: "aciklama_zorunlu" });
    }
    const hedefIstasyonlar: Record<HataTuru, Istasyon> = {
      kaynak: "kaynak_tamiri", boya: "boya", montaj: "montaj",
    };
    const sonuc = gecis(dorse, acik, Object.freeze(uyeler.kontrolcu), { ...olay, aciklama: "  Gözlem. " });
    assert.equal(sonuc.ok, true);
    assert.deepEqual(sonuc.hataKaydi, { atolyeId: "a1", siparisId: "s1", tur, hedefIstasyon: hedefIstasyonlar[tur],
      aciklama: "Gözlem.", bildirenId: "s1", tarih: zaman });
    assert.deepEqual(sonuc.isKaydi, { islem: "kapat", id: "is1", bitis: zaman });
    assert.equal(sonuc.siparis.montajIsiVar, tur === "montaj");
    assert.equal(sonuc.siparis.musteriAsama, "son_kontrolde");
  });
}

test("Boyacı boş açıklama gönderemez ve kaynak hatası açık iş oluşturmadan tamire yönlenir", () => {
  const boya = siparis("boyada");
  assert.deepEqual(gecis(boya, null, uyeler.boyaci, { ...olaylar[2], aciklama: " \t " }),
    { ok: false, neden: "aciklama_zorunlu" });
  assert.deepEqual(gecis(boya, null, uyeler.boyaci, { ...olaylar[2], aciklama: " Dikiş açık. " }), {
    ok: true, siparis: { durum: "kaynak_tamirinde", istasyon: "kaynak_tamiri", bekleyenUzmanlik: "kaynak",
      montajIsiVar: true, musteriAsama: "boyada", teslimTarihi: null },
    isKaydi: null, hataKaydi: { atolyeId: "a1", siparisId: "s1", tur: "kaynak", hedefIstasyon: "kaynak_tamiri",
      aciklama: "Dikiş açık.", bildirenId: "b1", tarih: zaman },
  });
});

test("Montaj bitince işaret kalkar, hatasız kontrolde hata yazılmaz, teslimde kuyruk ve tarih güncellenir", () => {
  const montaj = gecis(siparis("montajda"), isKaydi("montaj", "m1"), uyeler.montajci, olaylar[1]);
  assert.equal(montaj.ok, true);
  assert.deepEqual(montaj.siparis, { durum: "son_kontrolde", istasyon: "son_kontrol", bekleyenUzmanlik: null,
    montajIsiVar: false, musteriAsama: "son_kontrolde", teslimTarihi: null });
  const hazir = gecis({ ...siparis("montajda"), ...montaj.siparis }, isKaydi("son_kontrol", "s1"),
    uyeler.kontrolcu, olaylar[4]);
  assert.equal(hazir.ok, true);
  assert.deepEqual(hazir.isKaydi, { islem: "kapat", id: "is1", bitis: zaman });
  assert.equal(hazir.hataKaydi, null);
  assert.deepEqual(hazir.siparis, { durum: "teslime_hazir", istasyon: null, bekleyenUzmanlik: null,
    montajIsiVar: false, musteriAsama: "teslime_hazir", teslimTarihi: null });
  assert.deepEqual(gecis({ ...siparis("montajda"), ...hazir.siparis }, null, uyeler.patron, {
    ...olaylar[8], zaman: "2026-12-08T22:00:00Z", teslimTarihi: "2026-12-09",
  }), {
    ok: true, siparis: { durum: "teslim_edildi", istasyon: null, bekleyenUzmanlik: null,
      montajIsiVar: false, musteriAsama: "teslim_edildi", teslimTarihi: "2026-12-09" },
    isKaydi: null, hataKaydi: null,
  });
});

test("Müşteriye açık aşama geri gitmez ve düzeltme bitince müşteri bildirimi kalkar", () => {
  const teslim = "2026-12-28";
  const dorse = siparis("son_kontrolde", false);
  const tamir = gecis(dorse, isKaydi("son_kontrol", "s1"), uyeler.kontrolcu, olaylar[5]);
  assert.equal(tamir.ok, true);
  assert.deepEqual(musteriTakibi({ ...tamir.siparis, hedefTeslim: teslim }), {
    musteriAsama: "son_kontrolde", kaliteDuzeltmesi: true, hedefTeslim: teslim,
  });
  const boya = gecis({ ...dorse, ...tamir.siparis }, isKaydi("kaynak_tamiri", "k1"), uyeler.kaynakci, olaylar[3]);
  assert.equal(boya.ok, true);
  assert.equal(boya.siparis.istasyon, "boya");
  assert.equal(boya.siparis.bekleyenUzmanlik, "boya");
  assert.equal(musteriTakibi({ ...boya.siparis, hedefTeslim: teslim }).kaliteDuzeltmesi, true);
  const kontrol = gecis({ ...dorse, ...boya.siparis }, isKaydi("boya", "b1"), uyeler.boyaci, olaylar[1]);
  assert.equal(kontrol.ok, true);
  assert.deepEqual(musteriTakibi({ ...kontrol.siparis, hedefTeslim: teslim }), {
    musteriAsama: "son_kontrolde", kaliteDuzeltmesi: false, hedefTeslim: teslim,
  });
});

function uye(id: string) {
  return { id, atolyeId: "a1", aktif: true };
}

function siparis(durum: Durum, montajIsiVar = true): GecisSiparisi {
  const musteriAsama: MusteriAsama = durum === "kaynak_tamirinde" ? "boyada" : durum;
  return { id: "s1", atolyeId: "a1", durum, montajIsiVar, musteriAsama, teslimTarihi: null };
}

function isKaydi(istasyon: Istasyon, uyeId: string): IsKaydi {
  return { id: "is1", atolyeId: "a1", siparisId: "s1", istasyon, uyeId, bitis: null };
}

test("Tanımsız kontrol sonucu kayıt üretmeden reddedilir", () => {
  const olay = { tur: "kontrol_sonucu_gir", sonuc: "constructor", aciklama: "Örnek", zaman };
  assert.deepEqual(gecis(siparis("son_kontrolde"), isKaydi("son_kontrol", "s1"),
    uyeler.kontrolcu, olay as Olay), { ok: false, neden: "olay_gecersiz" });
});
