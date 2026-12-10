"use client";

import { useState, type FormEvent } from "react";
import type { TrackingResult } from "../lib/api-types";
import { errorLabel, post } from "../lib/client-api";
import { dateLabel, stages } from "../lib/display";

export function TrackingForm() {
  const [result, setResult] = useState<TrackingResult>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const entries = Object.entries(stages);
  const active = entries.findIndex(([key]) => key === result?.musteri_asama);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { kod } = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError("");
    setResult(undefined);
    try {
      setResult(await post<TrackingResult>("takip", { kod }));
    } catch (cause) {
      setError(errorLabel(cause));
    } finally {
      setBusy(false);
    }
  }

  return <div className="frame-body lookup">
    <div className="current">
      <h2 aria-live="polite">{result ? result.kalite_duzeltmesi ? "Kalite düzeltmesi yapılıyor"
        : stages[result.musteri_asama][1] : "Sipariş takip"}</h2>
      {result?.hedef_teslim && <p className="date"><strong>Hedef teslim</strong>
        <time dateTime={result.hedef_teslim}>{dateLabel(result.hedef_teslim, true)}</time></p>}
      <form className="query" method="post" onSubmit={submit}>
        <label className="field">Takip kodu
          <input name="kod" className="mono" required maxLength={128} placeholder="TK-XXXX-XXXX-XXXX"
            spellCheck={false} autoComplete="off" autoCapitalize="characters" />
        </label>
        <button className="btn primary" type="submit" disabled={busy}>Sorgula</button>
      </form>
      {error && <p className="flag" role="alert">{error}</p>}
    </div>
    {result && <ol className="route" aria-label="Üretim aşamaları">{entries.map(([key, [label]], index) =>
      <li key={key} className={index < active ? "done" : undefined} aria-current={index === active ? "step" : undefined}>{label}</li>)}</ol>}
  </div>;
}
