import assert from "node:assert/strict";
import test from "node:test";
import { atolye, yeniSiparis } from "./index.ts";
import type { SiparisRetNedeni, SiparisTaslagi } from "./index.ts";

const bugun = "2026-12-08";

test("Geçerli sipariş Pres-Lazer kuyruğunda, montaj işaretli ve açık iş olmadan doğar", () => {
  const sonuc = yeniSiparis({ musteriId: "m1", ...atolye.sablonlar.standart_damperli }, bugun);
  assert.deepEqual(sonuc, {
    ok: true, siparis: { musteriId: "m1", tip: "damperli", dingil: 3, boy: 9.5, renk: "Kırmızı",
      opsiyonlar: ["hidrolik_silindir", "hardox_kasa"], acilisTarihi: bugun, hedefTeslim: null,
      durum: "siparis_alindi", istasyon: "pres_lazer", bekleyenUzmanlik: "pres_lazer",
      montajIsiVar: true, musteriAsama: "siparis_alindi", teslimTarihi: null },
    acikIs: null,
  });
});


const temel = Object.freeze({
  musteriId: "m1", tip: "lowbed", dingil: 3, boy: 10, renk: "Sarı", opsiyonlar: Object.freeze(["arac_rampasi"]),
});

const sinirlar = [
  ["damperli", 2, 7, ["hidrolik_silindir"]],
  ["damperli", 3, 10, ["hidrolik_silindir"]],
  ["lowbed", 3, 10, []],
  ["lowbed", 4, 14, ["genisletilebilir_tabla"]],
  ["tenteli", 2, 12, []],
  ["tenteli", 3, 13.6, ["yan_branda"]],
] as const;

for (const [tip, dingil, boy, opsiyonlar] of sinirlar) {
  test(tip + " " + dingil + " dingil ve " + boy + " m sınır değerlerini kabul eder", () => {
    const sonuc = yeniSiparis({ ...temel, tip, dingil, boy, opsiyonlar: [...opsiyonlar, "stepne", "takim_dolabi"] }, bugun);
    assert.equal(sonuc.ok, true);
    assert.equal(sonuc.siparis.dingil, dingil);
    assert.equal(sonuc.siparis.boy, boy);
  });
}

const gecersiz: readonly (readonly [string, SiparisTaslagi, SiparisRetNedeni])[] = [
  ["boş müşteri", { musteriId: "  " }, "musteri_zorunlu"],
  ["müşteri yok", { musteriId: undefined }, "musteri_zorunlu"],
  ["tip yok", { tip: undefined }, "tip_gecersiz"],
  ["tanımsız tip", { tip: "kapali" }, "tip_gecersiz"],
  ["prototip adı tip olamaz", { tip: "toString" }, "tip_gecersiz"],
  ["boş renk", { renk: " \t" }, "renk_zorunlu"],
  ["renk yok", { renk: undefined }, "renk_zorunlu"],
  ["ondalıklı dingil", { dingil: 3.5 }, "dingil_gecersiz"],
  ["metin dingil", { dingil: "3" }, "dingil_gecersiz"],
  ["NaN dingil", { dingil: NaN }, "dingil_gecersiz"],
  ["Lowbed alt dingil", { dingil: 2 }, "dingil_gecersiz"],
  ["Lowbed üst dingil", { dingil: 5 }, "dingil_gecersiz"],
  ["Damperli alt dingil", { tip: "damperli", dingil: 1 }, "dingil_gecersiz"],
  ["Damperli üst dingil", { tip: "damperli", dingil: 4 }, "dingil_gecersiz"],
  ["Tenteli alt dingil", { tip: "tenteli", dingil: 1 }, "dingil_gecersiz"],
  ["Tenteli üst dingil", { tip: "tenteli", dingil: 4 }, "dingil_gecersiz"],
  ["NaN kasa boyu", { boy: NaN }, "boy_gecersiz"],
  ["Infinity kasa boyu", { boy: Infinity }, "boy_gecersiz"],
  ["-Infinity kasa boyu", { boy: -Infinity }, "boy_gecersiz"],
  ["Lowbed alt boy", { boy: 9.99 }, "boy_gecersiz"],
  ["Lowbed üst boy", { boy: 14.01 }, "boy_gecersiz"],
  ["Damperli alt boy", { tip: "damperli", boy: 6.99 }, "boy_gecersiz"],
  ["Damperli üst boy", { tip: "damperli", boy: 10.01 }, "boy_gecersiz"],
  ["Tenteli alt boy", { tip: "tenteli", boy: 11.99 }, "boy_gecersiz"],
  ["Tenteli üst boy", { tip: "tenteli", boy: 13.61 }, "boy_gecersiz"],
  ["uyumsuz opsiyon", { opsiyonlar: ["hidrolik_silindir"] }, "opsiyon_gecersiz"],
  ["tanımsız opsiyon", { opsiyonlar: ["kapak"] }, "opsiyon_gecersiz"],
  ["metin opsiyon listesi", { opsiyonlar: "arac_rampasi" }, "opsiyon_gecersiz"],
  ["yinelenen opsiyon", { opsiyonlar: ["stepne", "stepne"] }, "opsiyon_tekrari"],
  ["silindirsiz Damperli", { tip: "damperli", boy: 9.5, opsiyonlar: ["hardox_kasa"] }, "zorunlu_opsiyon_eksik"],
  ["açılıştan önce teslim", { hedefTeslim: "2026-12-07" }, "hedef_teslim_acilistan_once"],
  ["geçersiz takvim günü", { hedefTeslim: "2027-02-29" }, "hedef_teslim_gecersiz"],
  ["sıfır yıl", { hedefTeslim: "0000-01-01" }, "hedef_teslim_gecersiz"],
  ["yerel biçimli teslim", { hedefTeslim: "08.12.2026" }, "hedef_teslim_gecersiz"],
];

for (const [ad, degisim, neden] of gecersiz) {
  test(ad + " reddedilir", () => {
    assert.deepEqual(yeniSiparis({ ...temel, ...degisim }, bugun), { ok: false, neden });
  });
}

test("Sipariş günü ve artık yılın 29 Şubat günü teslim hedefi olabilir", () => {
  for (const hedefTeslim of [bugun, "2028-02-29"]) {
    const sonuc = yeniSiparis(Object.freeze({ ...temel, hedefTeslim }), bugun);
    assert.equal(sonuc.ok, true);
    assert.equal(sonuc.siparis.hedefTeslim, hedefTeslim);
    assert.notEqual(sonuc.siparis.opsiyonlar, temel.opsiyonlar);
  }
  assert.deepEqual(yeniSiparis(temel, "2026-11-31"), { ok: false, neden: "acilis_tarihi_gecersiz" });
});

test("Hazır şablonlar beklenen özellikleri taşır ve hepsi sipariş doğrulamasından geçer", () => {
  assert.deepEqual(atolye.sablonlar, {
    standart_damperli: { tip: "damperli", dingil: 3, boy: 9.5, renk: "Kırmızı",
      opsiyonlar: ["hidrolik_silindir", "hardox_kasa"] },
    standart_lowbed: { tip: "lowbed", dingil: 4, boy: 12, renk: "Sarı", opsiyonlar: ["arac_rampasi"] },
    standart_tenteli: { tip: "tenteli", dingil: 3, boy: 13.6, renk: "Mavi", opsiyonlar: ["yan_branda"] },
  });
  for (const sablon of Object.values(atolye.sablonlar)) {
    assert.equal(yeniSiparis({ ...sablon, musteriId: "m1" }, bugun).ok, true);
  }
});

test("Atölye hedefleri ve pano sırası onaylanan tasarımla uyumludur", () => {
  assert.deepEqual(atolye.panoSirasi, [
    "pres_lazer", "kaynak", "kumlama", "boya", "montaj", "son_kontrol", "teslime_hazir",
  ]);
  assert.deepEqual(atolye.istasyonPanoSutunu, { kaynak_tamiri: "kaynak" });
  assert.deepEqual(Object.fromEntries(Object.entries(atolye.istasyonlar).map(([id, istasyon]) => [id, istasyon.hedefSureGun])),
    { pres_lazer: 2, kaynak: 7, kumlama: 1, boya: 1, kaynak_tamiri: 1, montaj: 2, son_kontrol: 1 });
});
