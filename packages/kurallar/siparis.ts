import { tipler } from "./atolye.config.ts";
import type { DorseTipi, Opsiyon } from "./atolye.config.ts";
import { durumAlanlari } from "./durum.ts";
import type { DurumAlanlari } from "./durum.ts";

export type SiparisTaslagi = Readonly<{
  musteriId?: unknown;
  tip?: unknown;
  dingil?: unknown;
  boy?: unknown;
  renk?: unknown;
  opsiyonlar?: unknown;
  hedefTeslim?: unknown;
}>;

export type YeniSiparis = DurumAlanlari & {
  musteriId: string;
  tip: DorseTipi;
  dingil: number;
  boy: number;
  renk: string;
  opsiyonlar: readonly Opsiyon[];
  acilisTarihi: string;
  hedefTeslim: string | null;
};

export type SiparisRetNedeni =
  | "musteri_zorunlu" | "tip_gecersiz" | "dingil_gecersiz" | "boy_gecersiz" | "renk_zorunlu"
  | "opsiyon_gecersiz" | "opsiyon_tekrari" | "zorunlu_opsiyon_eksik"
  | "acilis_tarihi_gecersiz" | "hedef_teslim_gecersiz" | "hedef_teslim_acilistan_once";

export type YeniSiparisSonucu =
  | { ok: false; neden: SiparisRetNedeni }
  | { ok: true; siparis: YeniSiparis; acikIs: null };

export function yeniSiparis(taslak: SiparisTaslagi, acilisTarihi: string): YeniSiparisSonucu {
  const { tip, dingil, boy } = taslak;
  const musteriId = typeof taslak.musteriId === "string" ? taslak.musteriId.trim() : "";
  const renk = typeof taslak.renk === "string" ? taslak.renk.trim() : "";
  if (!musteriId) return { ok: false, neden: "musteri_zorunlu" };
  if (!dorseTipiMi(tip)) return { ok: false, neden: "tip_gecersiz" };
  const ayarlar = tipler[tip];
  if (typeof dingil !== "number" || !Number.isInteger(dingil) || dingil < ayarlar.dingil[0] || dingil > ayarlar.dingil[1]) {
    return { ok: false, neden: "dingil_gecersiz" };
  }
  if (typeof boy !== "number" || !Number.isFinite(boy) || boy < ayarlar.boy[0] || boy > ayarlar.boy[1]) {
    return { ok: false, neden: "boy_gecersiz" };
  }
  if (!renk) return { ok: false, neden: "renk_zorunlu" };

  const secimler: unknown = taslak.opsiyonlar ?? [];
  if (!Array.isArray(secimler)) return { ok: false, neden: "opsiyon_gecersiz" };
  const secilenOpsiyonlar: readonly unknown[] = secimler;
  const opsiyonlar = new Set<Opsiyon>();
  for (const secim of secilenOpsiyonlar) {
    const izinliOpsiyon = ayarlar.opsiyonlar.find(opsiyon => opsiyon === secim);
    if (!izinliOpsiyon) return { ok: false, neden: "opsiyon_gecersiz" };
    if (opsiyonlar.has(izinliOpsiyon)) return { ok: false, neden: "opsiyon_tekrari" };
    opsiyonlar.add(izinliOpsiyon);
  }
  if (ayarlar.zorunluOpsiyonlar.some(opsiyon => !opsiyonlar.has(opsiyon))) {
    return { ok: false, neden: "zorunlu_opsiyon_eksik" };
  }

  if (!takvimTarihiMi(acilisTarihi)) return { ok: false, neden: "acilis_tarihi_gecersiz" };
  const hedefTeslim = taslak.hedefTeslim ?? null;
  if (hedefTeslim !== null) {
    if (!takvimTarihiMi(hedefTeslim)) return { ok: false, neden: "hedef_teslim_gecersiz" };
    if (hedefTeslim < acilisTarihi) return { ok: false, neden: "hedef_teslim_acilistan_once" };
  }

  return {
    ok: true,
    siparis: {
      musteriId, tip, dingil, boy, renk, opsiyonlar: [...opsiyonlar], acilisTarihi, hedefTeslim,
      ...durumAlanlari("siparis_alindi", "siparis_alindi", true, null),
    },
    acikIs: null,
  };
}

function dorseTipiMi(tip: unknown): tip is DorseTipi {
  return typeof tip === "string" && Object.hasOwn(tipler, tip);
}

function takvimTarihiMi(tarih: unknown): tarih is string {
  if (typeof tarih !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(tarih) || tarih.startsWith("0000")) return false;
  const utc = new Date(tarih + "T00:00:00Z");
  return Number.isFinite(utc.valueOf()) && utc.toISOString().slice(0, 10) === tarih;
}
