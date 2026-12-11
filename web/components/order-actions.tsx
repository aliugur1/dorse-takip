"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { ApiError, errorLabel, post } from "../lib/client-api";

type Operation = "deliver" | "rotate";
type Intent = { siparis_id: string; demo_nesli: number | null; surum: number; istek_id: string };

export function OrderActions({ id, version, generation, ready }: {
  id: string; version: number; generation: number | null; ready: boolean;
}) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const pending = useRef<{ operation: Operation; intent: Intent }>(null);
  const [operation, setOperation] = useState<Operation>("rotate");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ code?: string }>();
  const [copyStatus, setCopyStatus] = useState("");
  const deliver = operation === "deliver";

  function open(next: Operation) {
    if (pending.current?.operation !== next) pending.current = null;
    setOperation(next);
    setError("");
    setResult(undefined);
    setCopyStatus("");
    dialog.current?.showModal();
  }

  async function confirm() {
    if (busy) return;
    setBusy(true);
    setError("");
    const intent = pending.current?.intent ?? {
      siparis_id: id, demo_nesli: generation, surum: version, istek_id: crypto.randomUUID(),
    };
    pending.current = { operation, intent };
    try {
      if (deliver) {
        await post("komut", { ...intent, tur: "teslim_et" });
        dialog.current?.close();
      } else {
        const response = await post<{ takip_kodu?: string }>("takip-yenile", intent);
        setResult({ code: response.takip_kodu });
      }
      pending.current = null;
      router.refresh();
    } catch (cause) {
      if (cause instanceof ApiError && cause.status < 500 && cause.status !== 429) {
        pending.current = null;
        if (cause.status === 409) router.refresh();
      }
      setError(errorLabel(cause));
    } finally {
      setBusy(false);
    }
  }

  async function copy(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopyStatus("Takip kodu kopyalandı.");
    } catch {
      setCopyStatus("Kodu seçerek kopyalayın.");
    }
  }

  return <div className="actions">
    {ready && <button className="btn primary" type="button" onClick={() => open("deliver")}>Teslim et</button>}
    <button className="btn" type="button" onClick={() => open("rotate")}>Takip kodunu yenile</button>
    <dialog className="frame" ref={dialog} aria-labelledby="order-action-title" onCancel={(event) => {
      if (busy) event.preventDefault();
    }}>
      <section className="frame-body">
        <h2 id="order-action-title">{result ? "Takip kodu yenilendi" : deliver ? "Sipariş teslim edilsin mi?" : "Takip kodu yenilensin mi?"}</h2>
        {result ? result.code ? <div>
          <code className="code" data-testid="yenilenen-takip-kodu">{result.code}</code>
          <p className="meta copy-status" role="status">{copyStatus}</p>
        </div> : <p>Yeni bir kod almak için takip kodunu yeniden yenileyin.</p>
          : <p>{deliver ? "Teslim tarihi kaydedilecek ve sipariş kapatılacak." : "Eski kod geçersiz olur. Yeni kodu müşteriyle paylaşın."}</p>}
        {error && <p className="flag" role="alert">{error}</p>}
        <div className="actions">
          {!result && <button className="btn primary" type="button" onClick={confirm} disabled={busy}>
            {busy ? "Kaydediliyor…" : deliver ? "Teslimi onayla" : "Kodu yenile"}
          </button>}
          {result?.code && <button className="btn primary" type="button" onClick={() => void copy(result.code!)}>Kodu kopyala</button>}
          <button className="btn" type="button" onClick={() => dialog.current?.close()} disabled={busy}>
            {result ? "Kapat" : "Vazgeç"}
          </button>
        </div>
      </section>
    </dialog>
  </div>;
}
