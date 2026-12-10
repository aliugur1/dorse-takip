import { atolye } from "@dorse-takip/kurallar";
import { TrackingForm } from "../../components/tracking";

export default function TrackingPage() {
  return <section className="frame">
    <header className="worktop"><span className="brand">{atolye.marka}</span><span>Sipariş takip</span></header>
    <TrackingForm />
  </section>;
}
