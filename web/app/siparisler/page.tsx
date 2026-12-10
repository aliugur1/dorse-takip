import Link from "next/link";
import { WorkshopHeader } from "../../components/frame";
import { allRows, patron } from "../../lib/queries";
import { dateLabel, orderNumber, statusLabel } from "../../lib/display";

export const dynamic = "force-dynamic";

export default async function Orders() {
  const { client } = await patron();
  const orders = await allRows((first, last) => client.from("siparis").select("*, musteri(ad)")
    .order("no", { ascending: false }).range(first, last));
  return <section className="frame">
    <WorkshopHeader current="siparisler" actions={<Link className="btn primary" href="/siparisler/yeni">Yeni sipariş</Link>} />
    <div className="frame-body">
      <h2>Siparişler</h2>
      <div className="table-wrap"><table>
        <thead><tr><th scope="col">Sipariş</th><th scope="col">Müşteri</th><th scope="col">Durum</th><th scope="col">Hedef teslim</th></tr></thead>
        <tbody>{orders.map((order) => <tr key={order.id}>
          <td><Link className="mono" href={"/siparisler/" + order.id}>{orderNumber(order.no, order.acilis_tarihi)}</Link></td>
          <td data-label="Müşteri">{order.musteri?.ad}</td>
          <td data-label="Durum">{statusLabel(order.durum)}</td>
          <td data-label="Hedef teslim">{order.hedef_teslim ? dateLabel(order.hedef_teslim) : "—"}</td>
        </tr>)}</tbody>
      </table></div>
    </div>
  </section>;
}
