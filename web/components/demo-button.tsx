"use client";

import { useState } from "react";
import { errorLabel, post } from "../lib/client-api";

export function DemoButton() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function open() {
    setBusy(true);
    setError("");
    try {
      await post("demo");
      window.location.assign("/pano");
    } catch (cause) {
      setError(errorLabel(cause));
      setBusy(false);
    }
  }
  return <>
    <button className="btn primary" type="button" disabled={busy} onClick={open}>Demoyu aç</button>
    {error && <p className="flag" role="alert">{error}</p>}
  </>;
}
