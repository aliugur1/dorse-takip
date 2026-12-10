import { atolye, type Durum } from "@dorse-takip/kurallar";

const isoDay = new Intl.DateTimeFormat("sv-SE", { timeZone: atolye.saatDilimi });
const longDay = new Intl.DateTimeFormat("tr-TR", { dateStyle: "long", timeZone: atolye.saatDilimi });

export function localDay(value: Date | string = new Date()) {
  if (typeof value === "string" && value.length === 10) return value;
  return isoDay.format(new Date(value));
}

export function dateLabel(value: string, long = false) {
  const day = localDay(value);
  return long ? longDay.format(new Date(day + "T12:00:00Z")) : day.split("-").reverse().join(".");
}

export function elapsedDays(start: string, end: string) {
  return (Date.parse(localDay(end)) - Date.parse(localDay(start))) / 86_400_000;
}

export function orderNumber(no: number, day: string) {
  return "D-" + day.slice(0, 4) + "-" + String(no).padStart(3, "0");
}

export const stages = {
  siparis_alindi: ["Sipariş alındı", "Sipariş alındı"],
  pres_lazerde: ["Pres-Lazer", "Pres-Lazerde"],
  kaynakta: ["Kaynak", "Kaynakta"],
  kumlamada: ["Kumlama", "Kumlamada"],
  boyada: ["Boya", "Boyada"],
  montajda: ["Montaj", "Montajda"],
  son_kontrolde: ["Son Kontrol", "Son Kontrolde"],
  teslime_hazir: ["Teslime hazır", "Teslime hazır"],
  teslim_edildi: ["Teslim edildi", "Teslim edildi"],
} as const;
export const statusLabel = (status: Durum) => status === "kaynak_tamirinde" ? "Kaynak tamirinde" : stages[status][1];
