import Link from "next/link";
import { atolye } from "@dorse-takip/kurallar";
import { StationVisits } from "../../../components/station-visits";
import { OrderActions } from "../../../components/order-actions";
import { WorkshopHeader } from "../../../components/frame";
import { dateLabel, elapsedDays, localDay, orderNumber, statusLabel } from "../../../lib/display";
import { orderDetails } from "../../../lib/queries";
import { stationVisits } from "../../../lib/reports";

export const dynamic = "force-dynamic";

export default async function OrderDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { order, jobs, errors, generation } = await orderDetails(id);
  const today = localDay();
  const reportPath = "/siparisler/" + id + "/rapor";
  const deliveryDifference = order.hedef_teslim ? elapsedDays(order.hedef_teslim, order.teslim_tarihi ?? today) : 0;
  return <section className="frame">
    <WorkshopHeader current="siparisler" />
    <div className="frame-body">
      <header>
        <h2 className="mono">{orderNumber(order.no, order.acilis_tarihi)}</h2>
        <p>{atolye.tipler[order.tip].etiket} · {order.dingil} dingil · {order.boy.toLocaleString("tr-TR")} m · {order.musteri?.ad}</p>
        <p className="meta">{statusLabel(order.durum)}{order.hedef_teslim && <>
          {" · Hedef teslim "}<time dateTime={order.hedef_teslim}>{dateLabel(order.hedef_teslim)}</time>
          {" · "}{deliveryDifference > 0
            ? <strong className="flag">Teslim hedefi {deliveryDifference} gün aşıldı</strong> : "Teslim hedefi aşılmadı"}
        </>}{order.teslim_tarihi && <>{" · Teslim tarihi "}
          <time dateTime={order.teslim_tarihi}>{dateLabel(order.teslim_tarihi)}</time></>}</p>
      </header>
      <StationVisits visits={stationVisits(jobs, today)} />
      {errors.length > 0 && <div className="table-wrap">
        <table aria-label="Hata kayıtları">
          <thead><tr><th scope="col">Hata</th><th scope="col">Açıklama</th><th scope="col">Bildiren</th><th scope="col">Tarih</th></tr></thead>
          <tbody>{errors.map((error) => <tr key={error.id}>
            <td>{atolye.istasyonlar[error.tur].etiket} hatası</td>
            <td data-label="Açıklama">{error.aciklama}</td>
            <td data-label="Bildiren">{error.uye?.ad ?? "—"}</td>
            <td data-label="Tarih"><time dateTime={error.tarih}>{dateLabel(error.tarih)}</time></td>
          </tr>)}</tbody>
        </table>
      </div>}
      <div className="actions">
        <a className="btn" href={reportPath + "/csv?tur=sure"} download>Süre raporu (CSV)</a>
        <a className="btn" href={reportPath + "/csv?tur=gecikme"} download>Gecikme raporu (CSV)</a>
        <Link className="btn" href={reportPath}>Yazdır / PDF</Link>
      </div>
      <OrderActions id={order.id} version={order.surum} generation={generation} ready={order.durum === "teslime_hazir"} />
    </div>
  </section>;
}
