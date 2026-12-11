import { dateLabel } from "../lib/display";
import type { stationVisits } from "../lib/reports";

export function StationVisits({ visits }: { visits: ReturnType<typeof stationVisits> }) {
  if (!visits.length) return <p className="meta">Henüz istasyon ziyareti yok.</p>;
  return <div className="table-wrap">
    <table aria-label="İstasyon süreleri">
      <thead><tr><th scope="col">İstasyon</th><th scope="col">Yapan</th><th scope="col">Başlangıç</th>
        <th scope="col">Bitiş</th><th scope="col" className="num">Gün</th><th scope="col" className="num">Hedef</th>
        <th scope="col" className="num">İstasyon farkı</th></tr></thead>
      <tbody>{visits.map(({ job, label, days, target, difference }) => <tr key={job.id}>
        <td>{label}</td><td data-label="Yapan">{job.uye?.ad ?? "—"}</td>
        <td data-label="Başlangıç"><time dateTime={job.baslangic}>{dateLabel(job.baslangic)}</time></td>
        <td data-label="Bitiş">{job.bitis ? <time dateTime={job.bitis}>{dateLabel(job.bitis)}</time> : "Sürüyor"}</td>
        <td className="num" data-label="Gün">{days}</td>
        <td className="num" data-label="Hedef">{target}</td>
        <td className={difference > 0 ? "num flag" : "num"} data-label="İstasyon farkı">
          {difference > 0 ? "+" + difference + " gün" : difference}
        </td>
      </tr>)}</tbody>
    </table>
  </div>;
}
