"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError, errorLabel, post } from "../lib/client-api";

export function ResetDemo({ generation }: { generation: number }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const intent = useRef<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function confirm() {
    setBusy(true);
    setError("");
    intent.current ??= crypto.randomUUID();
    try {
      await post("demo-sifirla", { demo_nesli: generation, istek_id: intent.current });
      dialog.current?.close();
      router.refresh();
    } catch (cause) {
      if (cause instanceof ApiError && cause.status < 500 && cause.status !== 429) {
        intent.current = null;
        if (cause.status === 409) router.refresh();
      }
      setError(errorLabel(cause));
    } finally {
      setBusy(false);
    }
  }

  return <>
    <button type="button" className="btn" onClick={() => dialog.current?.showModal()}>Demoyu sıfırla</button>
    <dialog className="frame" ref={dialog} aria-labelledby="sifirla-baslik"
      onCancel={(event) => { if (busy) event.preventDefault(); }}>
      <section className="frame-body">
        <header><h2 id="sifirla-baslik">Demo sıfırlansın mı?</h2>
          <p>Örnek siparişler baştan kurulur. Eski takip ve eşleştirme kodları geçersiz olur.</p></header>
        {error && <p className="flag" role="alert">{error}</p>}
        <div className="actions">
          <button className="btn danger" type="button" disabled={busy} onClick={confirm}>Demoyu sıfırla</button>
          <button className="btn" type="button" disabled={busy} onClick={() => dialog.current?.close()}>Vazgeç</button>
        </div>
      </section>
    </dialog>
  </>;
}
