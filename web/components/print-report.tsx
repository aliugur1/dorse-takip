"use client";

export function PrintReport() {
  return <button className="btn primary" type="button" onClick={() => window.print()}>Yazdır / PDF</button>;
}
