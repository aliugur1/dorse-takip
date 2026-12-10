import { atolye, gecis, type Uye, type Uzmanlik } from "@dorse-takip/kurallar";
import type { Tables } from "../../supabase/database.types.ts";

export type Member = Pick<Tables<"uye">, "id" | "atolye_id" | "ad" | "rol" | "uzmanlik" | "aktif">;
export type Job = Pick<Tables<"is_kaydi">, "id" | "istasyon" | "uye_id" | "baslangic" | "bitis">;
export type Order = Pick<Tables<"siparis">, "id" | "no" | "tip" | "dingil" | "boy" | "durum" | "istasyon"
  | "bekleyen_uzmanlik" | "musteri_asama" | "montaj_isi_var" | "teslim_tarihi" | "acilis_tarihi" | "surum">
  & { is_kaydi: Job[] };
export type CommandType = "ise_basla" | "isi_bitir";
export type Command = Readonly<{
  siparis_id: string;
  tur: CommandType;
  istek_id: string;
  demo_nesli: number;
  surum: number;
}>;

export const roles: readonly { label: string; rol: "usta" | "kontrolcu"; uzmanlik: Uzmanlik | null }[] = [
  ...atolye.panoSirasi.flatMap((station) => {
    if (station === "teslime_hazir") return [];
    const { uzmanlik, etiket } = atolye.istasyonlar[station];
    return uzmanlik ? [{ label: station === "boya" ? "Boyacı" : etiket + " ustası", rol: "usta" as const, uzmanlik }] : [];
  }),
  { label: "Kalite kontrolcü", rol: "kontrolcu", uzmanlik: null },
];

export function pairingCode(input: string) {
  const code = input.toUpperCase().replace(/[\s-]/g, "");
  return /^[0-9A-HJKMNP-TV-Z]{8}$/.test(code) ? code : null;
}

export function openJob(order: Order) {
  return order.is_kaydi.find((job) => job.bitis === null && job.istasyon === order.istasyon);
}

export function workQueue(orders: readonly Order[], member: Member) {
  const visible = orders.filter((order) => member.aktif && (member.rol === "kontrolcu"
    ? order.istasyon === "son_kontrol" : member.rol === "usta" && order.bekleyen_uzmanlik === member.uzmanlik));
  return { running: visible.filter(openJob), waiting: visible.filter((order) => !openJob(order)) };
}

export function availableCommand(order: Order, member: Member, now: string) {
  // The shared rules cover later stations. The web write endpoint handles only Pres-Lazer.
  if (order.istasyon !== "pres_lazer" || member.rol !== "usta" || !member.uzmanlik) return null;
  const worker: Uye = { id: member.id, atolyeId: member.atolye_id, aktif: member.aktif,
    rol: "usta", uzmanlik: member.uzmanlik };
  const job = openJob(order);
  const tur: CommandType = job ? "isi_bitir" : "ise_basla";
  const result = gecis({
    id: order.id, atolyeId: member.atolye_id, durum: order.durum, musteriAsama: order.musteri_asama,
    montajIsiVar: order.montaj_isi_var, teslimTarihi: order.teslim_tarihi,
  }, job ? {
    id: job.id, atolyeId: member.atolye_id, siparisId: order.id, istasyon: job.istasyon,
    uyeId: job.uye_id, bitis: job.bitis,
  } : null, worker, { tur, zaman: now });
  return result.ok ? { tur, nextStation: result.siparis.istasyon } : null;
}

export function commandIntent(order: Order, generation: number, type: CommandType, makeId: () => string): Command {
  return { siparis_id: order.id, demo_nesli: generation, tur: type, surum: order.surum, istek_id: makeId() };
}

export type ApiIssue = { status: number; code?: string };
export function commandFailure({ status, code }: ApiIssue) {
  if (status === 401) return "session";
  if (status === 409 || status === 403) return "reload";
  if (status === 0 || status === 429 || status >= 500) return "retry";
  if (code === "yetki_yok") return "reload";
  return "reject";
}

export function commandRecovery(intent: Command, issue: ApiIssue) {
  const action = commandFailure(issue);
  return { action, pending: action === "retry" ? intent : undefined };
}

export function issueLabel({ status, code }: ApiIssue) {
  if (status === 0) return "Bağlantı kurulamadı. Tekrar deneyin.";
  if (status === 401) return "Oturum sona erdi. Demoya yeniden bağlanın.";
  if (status === 429) return "Çok fazla deneme. Bir dakika sonra tekrar deneyin.";
  if (code === "eslesme_kodu_gecersiz") return "Kod geçersiz. Web’den yeni bir kod isteyin.";
  if (code === "uye_zaten_var") return "Bu oturum başka bir demoya bağlı.";
  if (status === 409) return "İş kuyruğu değişti ve yeniden yüklendi.";
  if (status === 403) return "Bu işlem için yetkiniz yok.";
  return "İşlem tamamlanamadı. Tekrar deneyin.";
}
