import { istasyonlar } from "./atolye.config.ts";
import type { Istasyon, Uzmanlik } from "./atolye.config.ts";

const normalAsamalar = [
  "siparis_alindi", "pres_lazerde", "kaynakta", "kumlamada", "boyada", "montajda",
  "son_kontrolde", "teslime_hazir", "teslim_edildi",
] as const;

export type MusteriAsama = (typeof normalAsamalar)[number];
export type Durum = MusteriAsama | "kaynak_tamirinde";

export const durumIstasyonlari = {
  siparis_alindi: "pres_lazer", pres_lazerde: "pres_lazer", kaynakta: "kaynak",
  kumlamada: "kumlama", boyada: "boya", montajda: "montaj", son_kontrolde: "son_kontrol",
  kaynak_tamirinde: "kaynak_tamiri", teslime_hazir: null, teslim_edildi: null,
} as const satisfies Record<Durum, Istasyon | null>;

export type DurumAlanlari = {
  durum: Durum;
  istasyon: Istasyon | null;
  bekleyenUzmanlik: Uzmanlik | null;
  montajIsiVar: boolean;
  musteriAsama: MusteriAsama;
  teslimTarihi: string | null;
};

export function durumAlanlari(
  durum: Durum, musteriAsama: MusteriAsama, montajIsiVar: boolean, teslimTarihi: string | null,
): DurumAlanlari {
  const istasyon = durumIstasyonlari[durum];
  const ilerledi = durum !== "kaynak_tamirinde" &&
    normalAsamalar.indexOf(durum) > normalAsamalar.indexOf(musteriAsama);
  return {
    durum,
    istasyon,
    bekleyenUzmanlik: istasyon === null ? null : istasyonlar[istasyon].uzmanlik,
    montajIsiVar,
    musteriAsama: ilerledi ? durum : musteriAsama,
    teslimTarihi,
  };
}

export function musteriTakibi(siparis: {
  readonly durum: Durum;
  readonly musteriAsama: MusteriAsama;
  readonly hedefTeslim: string | null;
}) {
  const { durum, musteriAsama, hedefTeslim } = siparis;
  return {
    musteriAsama,
    kaliteDuzeltmesi: durum === "kaynak_tamirinde" ||
      normalAsamalar.indexOf(durum) < normalAsamalar.indexOf(musteriAsama),
    hedefTeslim,
  };
}
