import { notFound, redirect } from "next/navigation";
import { browserSession, membership } from "./auth";

export async function patron() {
  const client = await browserSession();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect("/");
  const member = await membership(client, user);
  if (!member || member.rol !== "patron") redirect("/");
  const { data: workshop, error } = await client.from("atolye").select("*").eq("id", member.atolye_id).single();
  if (error) throw error;
  return { client, workshop };
}

export async function allRows<T>(getPage: (first: number, last: number) =>
  PromiseLike<{ data: T[] | null; error: unknown }>) {
  const collected: T[] = [];
  const size = 500;
  for (let first = 0; ; first += size) {
    const { data, error } = await getPage(first, first + size - 1);
    if (error) throw error;
    if (!data) throw new Error("Data API returned no page");
    collected.push(...data);
    if (data.length < size) return collected;
  }
}

export async function orderDetails(id: string) {
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) notFound();
  const { client, workshop } = await patron();
  const { data: order, error } = await client.from("siparis").select("*, musteri(ad)").eq("id", id).maybeSingle();
  if (error) throw error;
  if (!order) notFound();
  const [jobs, errors] = await Promise.all([
    allRows((first, last) => client.from("is_kaydi").select("*, uye(ad)")
      .eq("siparis_id", id).order("baslangic").order("id").range(first, last)),
    allRows((first, last) => client.from("hata_kaydi").select("*, uye(ad)")
      .eq("siparis_id", id).order("tarih", { ascending: false }).order("id").range(first, last)),
  ]);
  return { order, jobs, errors, generation: workshop.demo_bitis ? workshop.demo_nesli : null };
}
