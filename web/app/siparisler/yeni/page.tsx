import { WorkshopHeader } from "../../../components/frame";
import { NewOrder } from "../../../components/new-order";
import { localDay } from "../../../lib/display";
import { allRows, patron } from "../../../lib/queries";

export const dynamic = "force-dynamic";

export default async function NewOrderPage() {
  const { client, workshop } = await patron();
  const customers = await allRows((first, last) => client.from("musteri").select("id, ad")
    .order("ad").order("id").range(first, last));
  return <section className="frame">
    <WorkshopHeader current="siparisler" />
    <NewOrder customers={customers} today={localDay()} generation={workshop.demo_bitis ? workshop.demo_nesli : null} />
  </section>;
}
