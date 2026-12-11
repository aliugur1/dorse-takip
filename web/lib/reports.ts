import { atolye, type Istasyon } from "@dorse-takip/kurallar";
import { elapsedDays } from "./display";
import type { orderDetails } from "./queries";

export type StationJobs = Awaited<ReturnType<typeof orderDetails>>["jobs"];

export function stationVisits(jobs: StationJobs, today: string) {
  return jobs.map((job) => {
    const station = atolye.istasyonlar[job.istasyon];
    const days = elapsedDays(job.baslangic, job.bitis ?? today);
    return { job, label: station.etiket, days, target: station.hedefSureGun, difference: days - station.hedefSureGun };
  });
}

export function stationTotals(visits: ReturnType<typeof stationVisits>) {
  const totals = new Map<Istasyon, { label: string; visits: number; days: number; target: number }>();
  for (const { job, label, days, target } of visits) {
    const total = totals.get(job.istasyon);
    if (total) {
      total.visits++;
      total.days += days;
    } else {
      totals.set(job.istasyon, { label, visits: 1, days, target });
    }
  }
  return Array.from(totals.values(), (total) => ({ ...total, difference: total.days - total.target }));
}

export function csv(rows: readonly (readonly (string | number)[])[]) {
  const cell = (value: string | number) => {
    if (typeof value === "number") return String(value);
    const safe = /^[\t\r\n]|^\s*[=+\-@＝＋－＠]/u.test(value) ? "'" + value : value;
    return '"' + safe.replaceAll('"', '""') + '"';
  };
  return "\uFEFF" + rows.map((row) => row.map(cell).join(",")).join("\r\n") + "\r\n";
}
