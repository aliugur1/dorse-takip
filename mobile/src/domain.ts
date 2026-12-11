import { atolye, gecis, type Olay, type Uye, type Uzmanlik } from "@dorse-takip/kurallar";
import type { Tables } from "../../supabase/database.types.ts";

export type Member = Pick<Tables<"uye">, "id" | "atolye_id" | "ad" | "rol" | "uzmanlik" | "aktif">;
export type Job = Pick<Tables<"is_kaydi">, "id" | "istasyon" | "uye_id" | "baslangic" | "bitis">;
export type Order = Pick<Tables<"siparis">, "id" | "no" | "tip" | "dingil" | "boy" | "durum" | "istasyon"
  | "bekleyen_uzmanlik" | "musteri_asama" | "montaj_isi_var" | "teslim_tarihi" | "acilis_tarihi" | "surum">
  & { is_kaydi: Job[] };
export const inspectionResults = [
  ["hata_yok", "Hata yok"], ["kaynak", "Kaynak hatası"], ["boya", "Boya hatası"], ["montaj", "Montaj hatası"],
] as const;
export type InspectionResult = (typeof inspectionResults)[number][0];
export type Action =
  | { tur: "ise_basla" | "isi_bitir" | "tamiri_bitir" }
  | { tur: "kaynak_hatasi_bildir"; aciklama: string }
  | { tur: "kontrol_sonucu_gir"; sonuc: InspectionResult; aciklama?: string };
export type Command = Readonly<{
  siparis_id: string;
  istek_id: string;
  demo_nesli: number;
  surum: number;
} & Action>;

export type MobileRole = { label: string; rol: "usta" | "kontrolcu"; uzmanlik: Uzmanlik | null };
export const roles: readonly MobileRole[] = [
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

function transition(order: Order, member: Member, event: Olay) {
  const identity = { id: member.id, atolyeId: member.atolye_id, aktif: member.aktif };
  const worker: Uye | null = member.rol === "usta" && member.uzmanlik
    ? { ...identity, rol: member.rol, uzmanlik: member.uzmanlik }
    : member.rol === "kontrolcu" ? { ...identity, rol: member.rol } : null;
  const job = openJob(order);
  return gecis({
    id: order.id, atolyeId: member.atolye_id, durum: order.durum, musteriAsama: order.musteri_asama,
    montajIsiVar: order.montaj_isi_var, teslimTarihi: order.teslim_tarihi,
  }, job ? {
    id: job.id, atolyeId: member.atolye_id, siparisId: order.id, istasyon: job.istasyon,
    uyeId: job.uye_id, bitis: job.bitis,
  } : null, worker, event);
}

export function availableCommand(order: Order, member: Member, now: string) {
  let event: Olay = { tur: "ise_basla", zaman: now };
  if (openJob(order)) {
    if (order.istasyon === "son_kontrol") event = { tur: "kontrol_sonucu_gir", zaman: now, sonuc: "hata_yok" };
    else event = { tur: order.istasyon === "kaynak_tamiri" ? "tamiri_bitir" : "isi_bitir", zaman: now };
  }
  const result = transition(order, member, event);
  return result.ok ? { tur: event.tur, nextStation: result.siparis.istasyon } : null;
}

export function canReportWeldError(order: Order, member: Member, now: string) {
  const result = transition(order, member, { tur: "kaynak_hatasi_bildir", zaman: now });
  return !result.ok && result.neden === "aciklama_zorunlu";
}

export function commandIntent(order: Order, generation: number, action: Action, makeId: () => string): Command {
  return { ...action, siparis_id: order.id, demo_nesli: generation, surum: order.surum, istek_id: makeId() };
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
  if (code === "aciklama_zorunlu") return "Hata açıklaması girin.";
  if (code === "uye_zaten_var") return "Bu oturum başka bir demoya bağlı.";
  if (status === 409) return "İş kuyruğu değişti ve yeniden yüklendi.";
  if (status === 403) return "Bu işlem için yetkiniz yok.";
  return "İşlem tamamlanamadı. Tekrar deneyin.";
}
