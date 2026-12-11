import { localDay, orderNumber } from "../../../../../lib/display";
import { orderDetails } from "../../../../../lib/queries";
import { csv, stationTotals, stationVisits } from "../../../../../lib/reports";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const kind = new URL(request.url).searchParams.get("tur");
  if (kind !== "sure" && kind !== "gecikme") return new Response(null, { status: 400 });
  const { order, jobs } = await orderDetails(id);
  const visits = stationVisits(jobs, localDay());
  const rows = kind === "sure" ? [
    ["İstasyon", "Yapan", "Başlangıç", "Bitiş", "Gün", "Hedef", "İstasyon farkı"],
    ...visits.map(({ job, label, days, target, difference }) =>
      [label, job.uye?.ad ?? "", localDay(job.baslangic), job.bitis ? localDay(job.bitis) : "Sürüyor", days, target, difference]),
  ] : [
    ["İstasyon", "Ziyaret", "Toplam gün", "Hedef", "İstasyon farkı"],
    ...stationTotals(visits).map(({ label, visits: count, days, target, difference }) => [label, count, days, target, difference]),
  ];
  const filename = orderNumber(order.no, order.acilis_tarihi) + "-" + kind + ".csv";
  return new Response(csv(rows), { headers: {
    "Cache-Control": "private, no-store",
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": 'attachment; filename="' + filename + '"',
  } });
}
