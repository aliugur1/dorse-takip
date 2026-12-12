import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { Client } from "pg";
import { createClient } from "@supabase/supabase-js";

process.loadEnvFile(fileURLToPath(new URL("../../web/.env.local", import.meta.url)));

async function mobileHeaders() {
  const supabase = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await supabase.auth.signInAnonymously();
  if (error || !data.session) throw error ?? new Error("No anonymous session");
  return { Authorization: "Bearer " + data.session.access_token };
}

async function localDatabase<T>(action: (db: Client) => Promise<T>) {
  const connectionString = process.env.DORSE_TEST_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
  expect(["127.0.0.1", "localhost", "[::1]"]).toContain(new URL(connectionString).hostname);
  const db = new Client({ connectionString });
  await db.connect();
  try {
    return await action(db);
  } finally {
    await db.end();
  }
}

async function ageOpenJob(orderId: string) {
  return localDatabase(async (db) => {
    const opened = await db.query("update public.is_kaydi set baslangic = now() - interval '3 days' where siparis_id = $1 and bitis is null", [orderId]);
    expect(opened.rowCount).toBe(1);
    const aged = await db.query<{ hedef_teslim: string }>("update public.siparis set acilis_tarihi = (now() at time zone 'Europe/Istanbul')::date - 3, hedef_teslim = (now() at time zone 'Europe/Istanbul')::date - 1 where id = $1 returning hedef_teslim::text", [orderId]);
    return aged.rows[0].hedef_teslim;
  });
}

async function fits(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
}

test("patron order, one-time mobile pairing, production matrix and public tracking", async ({ page, browser, request }, info) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  const capture = (target: Page) => {
    target.on("pageerror", (error) => errors.push(error.message));
    target.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  };
  capture(page);
  await page.goto("/");
  await fits(page);
  const opening = page.waitForResponse((response) => response.url().endsWith("/api/demo"));
  await page.getByRole("button", { name: "Demoyu aç" }).click();
  expect((await opening).status()).toBe(200);
  await expect(page.getByRole("heading", { name: "Üretim panosu" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Üretim panosu" })).toBeVisible();
  await fits(page);

  await page.getByRole("link", { name: "Yeni sipariş" }).click();
  await page.getByLabel("Şablon").selectOption("standart_damperli");
  await expect(page.getByLabel("Renk")).toHaveValue("Kırmızı");
  await expect(page.getByLabel("Kasa boyu", { exact: false })).toHaveValue("9,5");
  if (info.project.name === "390px") {
    await page.getByRole("combobox", { name: "Müşteri", exact: true }).selectOption("yeni");
    await page.getByLabel("Ad", { exact: true }).fill("E2E Taşımacılık");
  }
  await fits(page);

  const saving = page.waitForResponse((response) => response.url().endsWith("/api/siparis"));
  await page.getByRole("button", { name: "Siparişi aç" }).click();
  const saved = await saving;
  expect(saved.status()).toBe(201);
  expect(saved.headers()["cache-control"]).toBe("no-store");
  const order = await saved.json();
  const code = page.getByTestId("takip-kodu");
  await expect(code).toHaveText(/^TK-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
  const orderCode = (await code.textContent())!;
  await page.getByRole("button", { name: "Kodu kopyala" }).click();
  await expect(page.getByText("Takip kodu kopyalandı.")).toBeVisible();
  await fits(page);

  const duplicate = await page.request.post("/api/siparis", { data: saved.request().postDataJSON() });
  expect(duplicate.status()).toBe(200);
  expect(await duplicate.json()).toEqual({ siparis_id: order.siparis_id, no: order.no, surum: order.surum });

  await page.getByRole("link", { name: "Pano", exact: true }).last().click();
  await page.getByRole("button", { name: "Telefonu bağla" }).click();
  const pairing = page.getByTestId("eslesme-kodu");
  await expect(pairing).toHaveText(/^[A-Z0-9]{4}-[A-Z0-9]{4}$/);
  const token = (await pairing.textContent())!;
  await fits(page);

  const mobile = await mobileHeaders();
  const wrongPair = await request.post("/api/eslestirme", { headers: mobile, data: { kod: token, rol: "patron" } });
  expect(wrongPair.status()).toBe(403);
  const paired = await request.post("/api/eslestirme", {
    headers: mobile, data: { kod: token, rol: "usta", uzmanlik: "pres_lazer" },
  });
  expect(paired.status()).toBe(200);
  const { demo_nesli } = await paired.json();
  const secondMobile = await mobileHeaders();
  const reused = await request.post("/api/eslestirme", {
    headers: secondMobile, data: { kod: token, rol: "usta", uzmanlik: "pres_lazer" },
  });
  expect(reused.status()).toBe(404);
  expect((await reused.json()).hata).toBe("eslesme_kodu_gecersiz");

  const start = { siparis_id: order.siparis_id, demo_nesli, surum: order.surum, tur: "ise_basla", istek_id: randomUUID() };
  const rejected = await page.request.post("/api/komut", { data: start });
  expect(rejected.status()).toBe(403);
  const started = await request.post("/api/komut", { headers: mobile, data: start });
  expect(started.status()).toBe(200);
  const startResult = await started.json();
  expect(startResult.surum).toBe(order.surum + 1);
  const finish = { ...start, surum: startResult.surum, tur: "isi_bitir", istek_id: randomUUID() };
  const finished = await request.post("/api/komut", { headers: mobile, data: finish });
  expect(finished.status()).toBe(200);
  const finishResult = await finished.json();
  expect(finishResult.surum).toBe(order.surum + 2);
  const repeated = await request.post("/api/komut", { headers: mobile, data: finish });
  expect(repeated.status()).toBe(200);
  expect(await repeated.json()).toEqual(finishResult);

  await page.goto("/siparisler/" + order.siparis_id);
  await expect(page.getByText("Demo Personeli")).toBeVisible();
  await expect(page.getByText(orderCode)).toHaveCount(0);
  await fits(page);

  const publicContext = await browser.newContext({ viewport: page.viewportSize()! });
  const customer = await publicContext.newPage();
  capture(customer);
  await customer.goto(new URL("/takip", page.url()).href);
  await fits(customer);
  await customer.getByLabel("Takip kodu").fill(orderCode.toLowerCase().replaceAll("-", " "));
  const lookup = customer.waitForResponse((response) => response.url().endsWith("/api/takip"));
  await customer.getByRole("button", { name: "Sorgula" }).click();
  const found = await lookup;
  expect(found.headers()["cache-control"]).toBe("no-store");
  expect(await found.json()).toEqual({ musteri_asama: "kaynakta", kalite_duzeltmesi: false, hedef_teslim: null });
  await expect(customer.getByRole("heading", { name: "Kaynakta" })).toBeVisible();
  await expect(customer.locator("[aria-current=step]")).toHaveText("Kaynak");
  expect(customer.url()).not.toContain(orderCode);
  await fits(customer);
  await publicContext.close();
  const issued = await page.request.post("/api/telefon", { data: {} });
  expect(issued.status()).toBe(200);
  const enrollment = await request.post("/api/eslestirme", { headers: secondMobile, data: {
    kod: (await issued.json()).kod, rol: "kontrolcu",
  } });
  expect(enrollment.status()).toBe(200);
  const switchTo = (uzmanlik: string | null, role = uzmanlik ? "usta" : "kontrolcu", generation = demo_nesli) =>
    request.post("/api/rol", { headers: mobile, data: { rol: role, uzmanlik, demo_nesli: generation } });
  expect((await switchTo(null, "patron")).status()).toBe(403);
  expect((await switchTo("kaynak", "usta", demo_nesli + 1)).status()).toBe(409);
  expect((await page.request.post("/api/rol", { data: { rol: "kontrolcu", demo_nesli } })).status()).toBe(403);
  let currentRole: string | null = "pres_lazer";

  let version = finishResult.surum;
  async function action(actor: string, tur: string, extra = {}, status = 200) {
    if (actor !== "patron" && actor !== "secondInspector") {
      const expertise = actor === "son_kontrol" ? null : actor;
      if (expertise !== currentRole) {
        const changed = await switchTo(expertise);
        expect(changed.status()).toBe(200);
        expect(await changed.json()).toEqual(await paired.json());
        currentRole = expertise;
      }
    }
    const data = { ...start, surum: version, tur, istek_id: randomUUID(), ...extra };
    const response = actor === "patron" ? await page.request.post("/api/komut", { data })
      : await request.post("/api/komut", { headers: actor === "secondInspector" ? secondMobile : mobile, data });
    const result = await response.json();
    expect(response.status(), JSON.stringify(result)).toBe(status);
    if (status === 200) expect(result.surum).toBe(++version);
    return data;
  }
  async function visit(actor: string, finish = "isi_bitir") {
    await action(actor, "ise_basla");
    await action(actor, finish);
  }
  async function inspect(sonuc: string) {
    await action("son_kontrol", "ise_basla");
    await action("son_kontrol", "kontrol_sonucu_gir", { sonuc, aciklama: "Kontrol düzeltmesi" });
  }

  await action("patron", "teslim_et", {}, 409);
  await action("boya", "ise_basla", {}, 403);
  await action("kaynak", "isi_bitir", {}, 409);
  await action("kaynak", "ise_basla");
  const targetDay = await ageOpenJob(order.siparis_id);
  await page.goto("/pano");
  await expect(page.getByRole("complementary", { name: "İstasyon gecikmesi" })).toHaveCount(0);
  await action("kaynak", "isi_bitir");
  await action("kumlama", "ise_basla");
  await ageOpenJob(order.siparis_id);
  await page.reload();
  await expect(page.getByRole("complementary", { name: "İstasyon gecikmesi" })).toContainText("Kumlama");
  await expect(page.locator("#is-" + order.siparis_id)).toContainText("Teslim hedefi");
  await action("kumlama", "isi_bitir");
  await action("boya", "kaynak_hatasi_bildir", { aciklama: "  " }, 400);
  const report = await action("boya", "kaynak_hatasi_bildir", { aciklama: "Kaynak dikişi" });
  const conflict = await request.post("/api/komut", { headers: mobile,
    data: { ...report, aciklama: "Farklı dikiş" } });
  expect(conflict.status()).toBe(409);
  const repair = await request.post("/api/takip", { data: { kod: orderCode } });
  expect(await repair.json()).toEqual({ musteri_asama: "boyada", kalite_duzeltmesi: true, hedef_teslim: targetDay });
  await visit("kaynak", "tamiri_bitir");
  await action("boya", "ise_basla");
  await action("boya", "kaynak_hatasi_bildir", { aciklama: "Kaynak dikişi" }, 409);
  await action("boya", "isi_bitir");
  await visit("montaj");
  await action("son_kontrol", "ise_basla");
  await action("son_kontrol", "ise_basla", {}, 409);
  await action("secondInspector", "kontrol_sonucu_gir", { sonuc: "hata_yok" }, 403);
  await action("son_kontrol", "kontrol_sonucu_gir", { sonuc: "kaynak" }, 400);
  await action("son_kontrol", "kontrol_sonucu_gir", { sonuc: "kaynak", aciklama: "Dikişi düzelt" });
  await visit("kaynak", "tamiri_bitir");
  await visit("boya");
  await inspect("boya");
  await visit("boya");
  await inspect("montaj");
  await visit("montaj");
  await inspect("hata_yok");
  await action("son_kontrol", "teslim_et", {}, 403);
  await page.goto("/siparisler/" + order.siparis_id);
  await expect(page.getByRole("table", { name: "Hata kayıtları" })).toContainText("Kaynak dikişi");
  await expect(page.getByText("Teslim hedefi 1 gün aşıldı")).toBeVisible();
  await page.getByRole("button", { name: "Teslim et", exact: true }).click();
  await page.getByRole("button", { name: "Vazgeç", exact: true }).click();
  await expect(page.getByText("Teslime hazır", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Teslim et", exact: true }).click();
  const delivery = page.waitForResponse((response) => response.url().endsWith("/api/komut"));
  await page.getByRole("button", { name: "Teslimi onayla" }).click();
  expect((await delivery).status()).toBe(200);
  version++;
  await expect(page.getByText("Teslim edildi", { exact: false })).toBeVisible();
  await expect(page.getByText("Teslim hedefi 1 gün aşıldı")).toBeVisible();

  const denied = await request.post("/api/takip-yenile", { headers: mobile, data: {
    ...start, surum: version, istek_id: randomUUID(),
  } });
  expect(denied.status()).toBe(403);
  await page.getByRole("button", { name: "Takip kodunu yenile", exact: true }).click();
  await page.getByRole("button", { name: "Vazgeç", exact: true }).click();
  const delivered = await request.post("/api/takip", { data: { kod: orderCode } });
  expect(await delivered.json()).toEqual({ musteri_asama: "teslim_edildi", kalite_duzeltmesi: false, hedef_teslim: targetDay });
  await action("patron", "teslim_et", {}, 409);

  await page.getByRole("button", { name: "Takip kodunu yenile", exact: true }).click();
  const rotating = page.waitForResponse((response) => response.url().endsWith("/api/takip-yenile"));
  await page.getByRole("button", { name: "Kodu yenile", exact: true }).click();
  const rotated = await rotating;
  expect(rotated.status()).toBe(200);
  const newCode = page.getByTestId("yenilenen-takip-kodu");
  await expect(newCode).toHaveText(/^TK-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
  await page.getByRole("button", { name: "Kodu kopyala", exact: true }).click();
  await expect(page.getByText("Takip kodu kopyalandı.")).toBeVisible();
  const replacement = (await newCode.textContent())!;
  const replay = await page.request.post("/api/takip-yenile", { data: rotated.request().postDataJSON() });
  expect(await replay.json()).toEqual({ siparis_id: order.siparis_id, surum: version + 1 });
  expect((await request.post("/api/takip", { data: { kod: orderCode } })).status()).toBe(404);

  const afterDelivery = await browser.newPage();
  await afterDelivery.goto(new URL("/takip", page.url()).href);
  await afterDelivery.getByLabel("Takip kodu").fill(replacement);
  await afterDelivery.getByRole("button", { name: "Sorgula" }).click();
  await expect(afterDelivery.getByRole("heading", { name: "Teslim edildi" })).toBeVisible();
  await expect(afterDelivery.getByText("Kaynak dikişi")).toHaveCount(0);
  await afterDelivery.close();
  const workerName = '  =1+1, "Rapor"\nSatır';
  await localDatabase(async (db) => {
    const visits = await db.query("update public.is_kaydi set baslangic = bitis - interval '1 day' where siparis_id = $1 and istasyon = 'boya'", [order.siparis_id]);
    expect(visits.rowCount).toBe(3);
    await db.query("update public.uye set ad = $1 where id = $2", [workerName, (await paired.json()).uye_id]);
  });
  await page.reload();
  const detailPath = new URL(page.url()).pathname;
  const anonymousReport = await request.get(detailPath + "/rapor/csv?tur=sure", { maxRedirects: 0 });
  expect(anonymousReport.status()).toBe(307);

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("link", { name: "Süre raporu (CSV)" }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/-sure\.csv$/);
  const durationReport = await page.request.get(detailPath + "/rapor/csv?tur=sure");
  expect(durationReport.headers()["cache-control"]).toBe("private, no-store");
  expect(await durationReport.text()).toContain('"' + "'" + workerName.replaceAll('"', '""') + '"');

  const summaryReport = await page.request.get(detailPath + "/rapor/csv?tur=gecikme");
  expect(await summaryReport.text()).toContain('"Boya",3,3,1,2\r\n');
  await page.getByRole("link", { name: "Yazdır / PDF" }).click();
  await expect(page.getByRole("heading", { name: "İstasyon gecikme raporu" })).toBeVisible();
  const summary = page.getByRole("table", { name: "İstasyon gecikme raporu" });
  const paintRow = summary.getByRole("row").filter({ has: page.getByRole("cell", { name: "Boya", exact: true }) });
  expect(await paintRow.getByRole("cell").allTextContents()).toEqual(["Boya", "3", "3", "1", "+2 gün"]);
  await fits(page);
  await page.evaluate(() => { window.print = () => { document.body.dataset.printed = "yes"; }; });
  await page.getByRole("button", { name: "Yazdır / PDF" }).click();
  await expect(page.locator("body")).toHaveAttribute("data-printed", "yes");
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("button", { name: "Yazdır / PDF" })).toBeHidden();
  await expect(summary).toBeVisible();
  expect(errors).toEqual([]);
});

test("two-minute demo from opening an order to resetting the paired workshop", async ({ page, browser, request }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Demoyu aç" }).click();
  const cards = page.locator(".order");
  await expect(cards).toHaveCount(1);
  const originalSample = await cards.getAttribute("id");
  await page.getByRole("link", { name: "Yeni sipariş" }).click();
  await page.getByLabel("Şablon").selectOption("standart_damperli");
  const saved = page.waitForResponse(response => response.url().endsWith("/api/siparis"));
  await page.getByRole("button", { name: "Siparişi aç" }).click();
  const { siparis_id, surum } = await (await saved).json();
  const tracking = await page.getByTestId("takip-kodu").innerText();
  await page.getByRole("link", { name: "Pano", exact: true }).last().click();

  await page.getByRole("button", { name: "Telefonu bağla" }).click();
  const mobile = await mobileHeaders();
  const pairing = await request.post("/api/eslestirme", { headers: mobile, data: {
    kod: await page.getByTestId("eslesme-kodu").innerText(), rol: "usta", uzmanlik: "pres_lazer",
  } });
  expect(pairing.status()).toBe(200);
  const { demo_nesli, uye_id } = await pairing.json();
  await page.getByRole("button", { name: "Kapat" }).click();
  const send = (data: object) => request.post("/api/komut", { headers: mobile, data });
  const start = { tur: "ise_basla", siparis_id, demo_nesli, surum, istek_id: randomUUID() };
  const started = await send(start);
  expect(started.status()).toBe(200);
  const finish = { ...start, tur: "isi_bitir", surum: (await started.json()).surum, istek_id: randomUUID() };
  expect((await send(finish)).status()).toBe(200);

  const customer = await browser.newPage({ viewport: page.viewportSize()! });
  try {
    await customer.goto(new URL("/takip", page.url()).href);
    await customer.getByLabel("Takip kodu").fill(tracking);
    await customer.getByRole("button", { name: "Sorgula" }).click();
    await expect(customer.getByRole("heading", { name: "Kaynakta" })).toBeVisible();

    const reset = page.getByRole("button", { name: "Demoyu sıfırla", exact: true });
    await reset.click();
    const dialog = page.getByRole("dialog", { name: "Demo sıfırlansın mı?" });
    await dialog.getByRole("button", { name: "Vazgeç" }).click();
    await expect(cards).toHaveCount(2);
    await reset.click();
    await fits(page);
    const resetting = page.waitForResponse(response => response.url().endsWith("/api/demo-sifirla"));
    await dialog.getByRole("button", { name: "Demoyu sıfırla" }).click();
    const response = await resetting;
    expect(response.status()).toBe(200);
    expect(await response.json()).toEqual({ demo_nesli: demo_nesli + 1 });
    await expect(cards).toHaveCount(1);
    await expect(cards).not.toHaveAttribute("id", originalSample!);
    await expect(cards).not.toHaveAttribute("id", "is-" + siparis_id);
    await customer.getByRole("button", { name: "Sorgula" }).click();
    await expect(customer.getByText("Bu takip koduna ait sipariş bulunamadı.")).toBeVisible();
    const stale = await send(finish);
    expect(stale.status()).toBe(409);
    expect((await stale.json()).hata).toBe("demo_nesli_uyusmuyor");

    // Read the replacement queue with the same phone session and its RLS policies.
    const phone = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
      global: { headers: mobile }, auth: { persistSession: false, autoRefreshToken: false },
    });
    const membership = await phone.from("uye").select("id").single();
    expect(membership.data).toEqual({ id: uye_id });
    const queue = await phone.from("siparis").select("id");
    expect(queue.data).toEqual([{ id: (await cards.getAttribute("id"))!.slice(3) }]);
  } finally {
    await customer.close();
  }
});
