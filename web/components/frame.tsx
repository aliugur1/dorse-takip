import { atolye } from "@dorse-takip/kurallar";
import Link from "next/link";
import type { ReactNode } from "react";

export function WorkshopHeader({ current, actions }: { current: "pano" | "siparisler"; actions?: ReactNode }) {
  return <header className="worktop">
    <span className="brand">{atolye.marka}</span>
    <nav aria-label="Patron menüsü">
      <Link href="/pano" aria-current={current === "pano" ? "page" : undefined}>Pano</Link>
      <Link href="/siparisler" aria-current={current === "siparisler" ? "page" : undefined}>Siparişler</Link>
    </nav>
    {actions && <div className="actions">{actions}</div>}
  </header>;
}
