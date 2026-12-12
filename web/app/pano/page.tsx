import Link from "next/link";
import { atolye } from "@dorse-takip/kurallar";
import { ResetDemo } from "../../components/reset-demo";
import { Pairing } from "../../components/pairing";
import { WorkshopHeader } from "../../components/frame";
import { dateLabel, elapsedDays, localDay, orderNumber, statusLabel } from "../../lib/display";
import { allRows, patron } from "../../lib/queries";

export const dynamic = "force-dynamic";

export default async function Board() {
  const { client, workshop } = await patron();
  const [orders, jobs] = await Promise.all([
    allRows((first, last) => client.from("siparis").select("*, musteri(ad)")
      .neq("durum", "teslim_edildi").order("no", { ascending: false }).range(first, last)),
    allRows((first, last) => client.from("is_kaydi").select("siparis_id, istasyon, baslangic")
      .is("bitis", null).order("id").range(first, last)),
  ]);
  const today = localDay();
  const currentJobs = new Map(jobs.map((job) => [job.siparis_id, job]));
  const late = new Map(orders.flatMap((order) => {
    const job = currentJobs.get(order.id);
    return job && job.istasyon === order.istasyon
      && elapsedDays(job.baslangic, today) > atolye.istasyonlar[job.istasyon].hedefSureGun ? [[order.id, job] as const] : [];
  }));
  const ready = orders.filter((order) => order.durum === "teslime_hazir").length;
  const laneFor = (order: (typeof orders)[number]) => order.istasyon === "kaynak_tamiri"
    ? atolye.istasyonPanoSutunu.kaynak_tamiri : order.istasyon ?? "teslime_hazir";

  return <section className="frame">
    <WorkshopHeader current="pano" actions={<>
      {workshop.demo_bitis && <>
        <Pairing key={"telefon-" + workshop.demo_nesli} />
        <ResetDemo key={"sifirla-" + workshop.demo_nesli} generation={workshop.demo_nesli} />
      </>}
      <Link className="btn primary" href="/siparisler/yeni">Yeni sipariş</Link>
    </>} />
    <div className="a-body">
      <header className="a-title">
        <div><h2>Üretim panosu</h2><p className="meta"><time dateTime={today}>{dateLabel(today, true)}</time></p></div>
        <ul className="kpis"><li><b>{orders.length - ready}</b> üretim kuyruğunda</li><li><b>{ready}</b> teslime hazır</li></ul>
      </header>
      {late.size > 0 && <aside className="alerts" aria-label="İstasyon gecikmesi">
        <strong>{late.size} iş istasyonda gecikiyor</strong>
        <div className="actions">{orders.filter((order) => late.has(order.id)).map((order) => <a key={order.id} href={"#is-" + order.id}>
          <span>{atolye.istasyonlar[late.get(order.id)!.istasyon].etiket} ·</span>
          <span className="mono">{orderNumber(order.no, order.acilis_tarihi)}</span>
        </a>)}</div>
      </aside>}
      <div className="lanes">{atolye.panoSirasi.map((lane) => {
        const items = orders.filter((order) => laneFor(order) === lane);
        return <section className="lane" key={lane} aria-labelledby={lane}>
          <h3 id={lane}>{lane === "teslime_hazir" ? "Teslime Hazır" : atolye.istasyonlar[lane].etiket} <span>{items.length}</span></h3>
          {items.map((order) => {
            const deliveryDelay = order.hedef_teslim ? elapsedDays(order.hedef_teslim, today) : 0;
            return <article className={"order" + (late.has(order.id) ? " late" : "")} id={"is-" + order.id} key={order.id}>
              <b className="mono">{orderNumber(order.no, order.acilis_tarihi)}</b>
              <span>{atolye.tipler[order.tip].etiket}</span>
              <span className="meta">{order.musteri?.ad} · {statusLabel(order.durum)}</span>
              {order.istasyon === "kaynak_tamiri" && <strong className="flag">Tamir</strong>}
              {order.hedef_teslim && <p className="order-date"><span className="meta">Hedef teslim</span>
                <time dateTime={order.hedef_teslim}>{dateLabel(order.hedef_teslim)}</time></p>}
              {deliveryDelay > 0 && <span className="flag">Teslim hedefi {deliveryDelay} gün aşıldı</span>}
              <Link className="btn small" href={"/siparisler/" + order.id}>Detay</Link>
            </article>;
          })}
        </section>;
      })}</div>
    </div>
  </section>;
}
