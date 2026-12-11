import { atolye } from "@dorse-takip/kurallar";
import { OrderActions } from "../../../components/order-actions";
import { WorkshopHeader } from "../../../components/frame";
import { dateLabel, elapsedDays, localDay, orderNumber, statusLabel } from "../../../lib/display";
import { orderDetails } from "../../../lib/queries";

export const dynamic = "force-dynamic";

export default async function OrderDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { order, jobs, errors, generation } = await orderDetails(id);
  const today = localDay();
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
      {jobs.length === 0 ? <p className="meta">Henüz istasyon ziyareti yok.</p> : <div className="table-wrap">
        <table aria-label="İstasyon süreleri">
          <thead><tr><th scope="col">İstasyon</th><th scope="col">Yapan</th><th scope="col">Başlangıç</th>
            <th scope="col">Bitiş</th><th scope="col" className="num">Gün</th><th scope="col" className="num">Hedef</th>
            <th scope="col" className="num">İstasyon farkı</th></tr></thead>
          <tbody>{jobs.map((job) => {
            const station = atolye.istasyonlar[job.istasyon];
            const days = elapsedDays(job.baslangic, job.bitis ?? today);
            const gap = days - station.hedefSureGun;
            return <tr key={job.id}>
              <td>{station.etiket}</td><td data-label="Yapan">{job.uye?.ad ?? "—"}</td>
              <td data-label="Başlangıç"><time dateTime={job.baslangic}>{dateLabel(job.baslangic)}</time></td>
              <td data-label="Bitiş">{job.bitis ? <time dateTime={job.bitis}>{dateLabel(job.bitis)}</time> : "Sürüyor"}</td>
              <td className="num" data-label="Gün">{days}</td>
              <td className="num" data-label="Hedef">{station.hedefSureGun}</td>
              <td className={gap > 0 ? "num flag" : "num"} data-label="İstasyon farkı">{gap > 0 ? "+" + gap + " gün" : gap}</td>
            </tr>;
          })}</tbody>
        </table>
      </div>}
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
      <OrderActions id={order.id} version={order.surum} generation={generation} ready={order.durum === "teslime_hazir"} />
    </div>
  </section>;
}
