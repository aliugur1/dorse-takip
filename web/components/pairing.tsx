"use client";

import { useEffect, useRef, useState } from "react";
import { post, errorLabel } from "../lib/client-api";
import type { PairingCode } from "../lib/api-types";

export function Pairing() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [code, setCode] = useState<PairingCode>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    if (!code) return;
    const update = () => setSeconds(Math.max(0, Math.ceil((Date.parse(code.kod_bitis) - Date.now()) / 1000)));
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [code]);

  async function generate() {
    setBusy(true);
    setError("");
    try {
      const result = await post<PairingCode>("telefon");
      setSeconds(Math.max(0, Math.ceil((Date.parse(result.kod_bitis) - Date.now()) / 1000)));
      setCode(result);
    } catch (cause) {
      setError(errorLabel(cause));
    } finally {
      setBusy(false);
    }
  }

  const remaining = [Math.floor(seconds / 60), seconds % 60].map((part) => String(part).padStart(2, "0")).join(":");
  return <>
    <button type="button" className="btn" onClick={() => {
      dialog.current?.showModal();
      if (!code || !seconds) void generate();
    }}>Telefonu bağla</button>
    <dialog className="frame" ref={dialog} aria-labelledby="telefon-baslik">
      <section className="frame-body">
        <header><h2 id="telefon-baslik">Telefonu bağla</h2><p className="meta">Mobil uygulamada bu kodu girip rolünü seç.</p></header>
        <div>
          {code && seconds > 0 && <code className="code" data-testid="eslesme-kodu">{code.kod}</code>}
          <p className="meta copy-status">{busy ? "Kod üretiliyor…" : code && (seconds > 0
            ? <>Tek kullanımlık · <span className="mono">{remaining}</span> kaldı</>
            : "Kodun süresi doldu.")}</p>
          {error && <p className="flag" role="alert">{error}</p>}
        </div>
        <div className="actions">
          <button className="btn primary" type="button" onClick={generate} disabled={busy}>Yeni kod üret</button>
          <button className="btn" type="button" onClick={() => dialog.current?.close()}>Kapat</button>
        </div>
      </section>
    </dialog>
  </>;
}
