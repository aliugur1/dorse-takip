import Link from "next/link";
import { PrintReport } from "../../../../components/print-report";
import { StationVisits } from "../../../../components/station-visits";
import { dateLabel, localDay, orderNumber } from "../../../../lib/display";
import { orderDetails } from "../../../../lib/queries";
import { stationTotals, stationVisits } from "../../../../lib/reports";

export const dynamic = "force-dynamic";

export default async function Report({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { order, jobs } = await orderDetails(id);
  const today = localDay();
  const visits = stationVisits(jobs, today);
  const totals = stationTotals(visits);

  return <section className="frame print-report">
    <div className="frame-body">
      <header>
        <h2>İstasyon gecikme raporu</h2>
        <p><span className="mono">{orderNumber(order.no, order.acilis_tarihi)}</span> · {order.musteri?.ad}</p>
        <p className="meta"><time dateTime={today}>{dateLabel(today, true)}</time></p>
      </header>
      <div className="actions print-controls">
        <PrintReport />
        <Link className="btn" href={"/siparisler/" + id}>Sipariş detayına dön</Link>
      </div>
      {totals.length > 0 && <div className="table-wrap">
        <table aria-label="İstasyon gecikme raporu">
          <thead><tr><th scope="col">İstasyon</th><th scope="col" className="num">Ziyaret</th>
            <th scope="col" className="num">Toplam gün</th><th scope="col" className="num">Hedef</th>
            <th scope="col" className="num">İstasyon farkı</th></tr></thead>
          <tbody>{totals.map(({ label, visits: count, days, target, difference }) => <tr key={label}>
            <td>{label}</td><td className="num" data-label="Ziyaret">{count}</td>
            <td className="num" data-label="Toplam gün">{days}</td>
            <td className="num" data-label="Hedef">{target}</td>
            <td className={difference > 0 ? "num flag" : "num"} data-label="İstasyon farkı">
              {difference > 0 ? "+" + difference + " gün" : difference}
            </td>
          </tr>)}</tbody>
        </table>
      </div>}
      <StationVisits visits={visits} />
    </div>
  </section>;
}
