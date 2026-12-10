import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

process.loadEnvFile(fileURLToPath(new URL("../../web/.env.local", import.meta.url)));

async function mobileHeaders() {
  const supabase = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await supabase.auth.signInAnonymously();
  if (error || !data.session) throw error ?? new Error("No anonymous session");
  return { Authorization: "Bearer " + data.session.access_token };
}

async function fits(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
}

test("patron order, one-time mobile pairing, Pres-Lazer and public tracking", async ({ page, browser, request }, info) => {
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
  expect(errors).toEqual([]);
});
