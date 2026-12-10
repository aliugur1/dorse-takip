"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { atolye, yeniSiparis, type DorseTipi, type Opsiyon } from "@dorse-takip/kurallar";
import { ApiError, errorLabel, post } from "../lib/client-api";
import type { OrderResult } from "../lib/api-types";
import { orderNumber } from "../lib/display";

const templates = {
  standart_damperli: "Standart Damperli",
  standart_lowbed: "Standart Lowbed",
  standart_tenteli: "Standart Tenteli",
} as const;

type Template = keyof typeof templates;
type Values = { tip: DorseTipi; renk: string; boy: string; dingil: string; opsiyonlar: readonly Opsiyon[] };
const initial: Values = { tip: "damperli", renk: "", boy: "", dingil: "", opsiyonlar: [] };

const messages: Record<string, string> = {
  dingil_gecersiz: "Bu dorse tipine uygun bir dingil sayısı girin.",
  boy_gecersiz: "Bu dorse tipine uygun bir kasa boyu girin.",
  zorunlu_opsiyon_eksik: "Hidrolik silindiri seçin.",
  renk_zorunlu: "Renk girin.",
  musteri_zorunlu: "Mevcut bir müşteri seçin veya yeni müşteri adı girin.",
  hedef_teslim_acilistan_once: "Hedef teslim tarihi sipariş tarihinden önce olamaz.",
};

export function NewOrder({ customers, today, generation }: {
  customers: { id: string; ad: string }[];
  today: string;
  generation: number | null;
}) {
  const [values, setValues] = useState<Values>(initial);
  const [customer, setCustomer] = useState(customers[0]?.id ?? "yeni");
  const [template, setTemplate] = useState<Template | "">("");
  const [saved, setSaved] = useState<OrderResult>();
  const [pending, setPending] = useState<object>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copyStatus, setCopyStatus] = useState("");
  const options = atolye.tipler[values.tip];

  function selectTemplate(value: Template | "") {
    setTemplate(value);
    if (value) {
      const selected = atolye.sablonlar[value];
      setValues({ ...selected, dingil: String(selected.dingil), boy: String(selected.boy).replace(".", ",") });
    }
  }

  function update(change: Partial<Values>) {
    setTemplate("");
    setValues({ ...values, ...change });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError("");
    let body = pending;
    if (!body) {
      const form = new FormData(event.currentTarget);
      const name = String(form.get("musteri_ad") ?? "").trim();
      const target = String(form.get("hedef_teslim") ?? "") || null;
      const draft = {
        musteriId: customer === "yeni" ? name : customer,
        tip: values.tip, renk: values.renk, dingil: Number(values.dingil),
        boy: Number(values.boy.replace(",", ".")), opsiyonlar: values.opsiyonlar, hedefTeslim: target,
      };
      const validated = yeniSiparis(draft, today);
      if (!validated.ok) {
        setError(messages[validated.neden] ?? "Sipariş alanlarını kontrol edin.");
        return;
      }
      body = {
        istek_id: crypto.randomUUID(), demo_nesli: generation, tip: draft.tip, renk: draft.renk,
        dingil: draft.dingil, boy: draft.boy, opsiyonlar: draft.opsiyonlar, hedef_teslim: target,
        ...(customer === "yeni" ? { musteri_ad: name, telefon: form.get("telefon"), eposta: form.get("eposta") }
          : { musteri_id: customer }),
      };
    }

    setPending(body);
    setBusy(true);
    try {
      setSaved(await post<OrderResult>("siparis", body));
      setPending(undefined);
    } catch (cause) {
      if (cause instanceof ApiError && cause.status < 500) setPending(undefined);
      setError(cause instanceof ApiError ? messages[cause.code] ?? errorLabel(cause) : errorLabel(cause));
    } finally {
      setBusy(false);
    }
  }

  if (saved) return <div className="frame-body">
    <header><h2>Sipariş açıldı</h2><p className="meta">
      <span className="mono">{orderNumber(saved.no, today)}</span> · {options.etiket}
    </p></header>
    {saved.takip_kodu ? <div><p>Takip kodu</p><code className="code" data-testid="takip-kodu">{saved.takip_kodu}</code>
      <p className="meta copy-status" aria-live="polite">{copyStatus || "Bu kod yalnızca burada gösterilir."}</p></div>
      : <p className="meta">Sipariş kaydedildi. Takip kodu ilk yanıtta gösterildi.</p>}
    <div className="actions">
      {saved.takip_kodu && <button className="btn primary" type="button" onClick={async () => {
        try {
          await navigator.clipboard.writeText(saved.takip_kodu!);
          setCopyStatus("Takip kodu kopyalandı.");
        } catch {
          setCopyStatus("Kodu seçip kopyalayın.");
        }
      }}>Kodu kopyala</button>}
      <Link className="btn" href={"/siparisler/" + saved.siparis_id}>Sipariş detayı</Link>
      <Link className="btn" href="/pano">Pano</Link>
    </div>
  </div>;

  return <form className="frame-body order-form" method="post" onSubmit={submit}>
    <h2>Yeni sipariş</h2>
    <fieldset disabled={Boolean(pending)} className="form-data" aria-label="Sipariş alanları">
      <div className="fields">
        <label className="field">Müşteri<select value={customer} onChange={(event) => setCustomer(event.target.value)}>
          {customers.map(({ id, ad }) => <option key={id} value={id}>{ad}</option>)}
          <option value="yeni">Yeni müşteri</option>
        </select></label>
        <label className="field">Şablon<select value={template} onChange={(event) => selectTemplate(event.target.value as Template | "")}>
          <option value="">Özel</option>
          {Object.entries(templates).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select></label>
        <label className="field">Dorse tipi<select value={values.tip} onChange={(event) =>
          update({ tip: event.target.value as DorseTipi, boy: "", dingil: "", opsiyonlar: [] })}>
          {Object.entries(atolye.tipler).map(([key, option]) => <option key={key} value={key}>{option.etiket}</option>)}
        </select></label>
        <label className="field">Renk<input required maxLength={100} value={values.renk}
          onChange={(event) => update({ renk: event.target.value })} /></label>
        <label className="field">Dingil sayısı<input required type="number" min={options.dingil[0]} max={options.dingil[1]}
          value={values.dingil} onChange={(event) => update({ dingil: event.target.value })} /></label>
        <label className="field">Kasa boyu, m ({options.boy.join("–")})<input required inputMode="decimal"
          value={values.boy} onChange={(event) => update({ boy: event.target.value })} /></label>
        <label className="field">Hedef teslim <span className="meta">İsteğe bağlı</span>
          <input className="mono" name="hedef_teslim" type="date" min={today} />
        </label>
      </div>
      {customer === "yeni" && <details open><summary>Yeni müşteri</summary><div className="fields">
        <label className="field">Ad<input name="musteri_ad" required maxLength={200} placeholder="Örnek Taşımacılık" /></label>
        <label className="field">Telefon <span className="meta">İsteğe bağlı</span><input name="telefon" type="tel" maxLength={80} /></label>
        <label className="field">E-posta <span className="meta">İsteğe bağlı</span><input name="eposta" type="email" maxLength={254} /></label>
      </div></details>}
      <fieldset>
        <legend>{options.etiket} opsiyonları</legend>
        <div className="checks">{options.opsiyonlar.map((option) => <label key={option}>
          <input type="checkbox" checked={values.opsiyonlar.includes(option)} onChange={(event) =>
            update({ opsiyonlar: event.target.checked ? [...values.opsiyonlar, option] : values.opsiyonlar.filter((x) => x !== option) })} />
          {atolye.opsiyonlar[option]}
        </label>)}</div>
      </fieldset>
    </fieldset>
    {error && <p className="flag" role="alert">{error}</p>}
    <div className="actions">
      <button className="btn primary" type="submit" disabled={busy}>{pending && !busy ? "Tekrar dene" : "Siparişi aç"}</button>
      <Link href="/pano">Vazgeç</Link>
    </div>
  </form>;
}
