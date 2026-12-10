import { atolye } from "@dorse-takip/kurallar";
import Link from "next/link";
import { redirect } from "next/navigation";
import { DemoButton } from "../components/demo-button";
import { browserSession, membership } from "../lib/auth";

export const dynamic = "force-dynamic";

export default async function Home() {
  const client = await browserSession();
  const { data: { user } } = await client.auth.getUser();
  if (user && (await membership(client, user))?.rol === "patron") redirect("/pano");
  return <section className="frame frame-body">
    <header><h2>Patron girişi</h2><p className="meta">{atolye.marka}</p></header>
    <div className="actions">
      <DemoButton />
      <Link className="btn" href="/takip">Sipariş takip</Link>
    </div>
  </section>;
}
