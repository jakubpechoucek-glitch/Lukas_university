import { useMemo } from 'react';
import { daysUntil, ENTRY_YEAR, KEY_DATES } from '@calc';
import { useData } from '../../context/DataContext';
import { formatDate } from '../../lib/format';

const today = () => new Date().toISOString().slice(0, 10);

export function Countdown({ date, now }) {
  const d = daysUntil(date, now);
  if (d < 0) return <span className="text-xs text-slate-400">proběhlo</span>;
  const cls = d <= 14 ? 'bg-red-100 text-red-700' : d <= 45 ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600';
  return <span className={`rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${cls}`}>{d === 0 ? 'dnes' : `za ${d} dní`}</span>;
}

function KeyDates({ system, title, now }) {
  const items = KEY_DATES.filter((k) => k.system === system);
  const next = items.find((k) => k.date >= now);
  return (
    <div className="card space-y-2">
      <h3 className="font-semibold">{title}</h3>
      <ul className="space-y-2">
        {items.map((k) => {
          const past = k.date < now;
          return (
            <li key={k.id} className={`rounded-lg border px-3 py-2 text-sm ${k === next ? 'border-cyan-400 bg-cyan-50' : 'border-slate-100'} ${past ? 'text-slate-400' : ''}`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="mr-2 font-semibold tabular-nums">{formatDate(k.date)}</span>
                  {k.estimate && <span className="mr-2 rounded bg-amber-100 px-1.5 py-0.5 text-xs font-medium text-amber-800" title="Oficiální termín ještě není zveřejněný">odhad</span>}
                  {k.at && <span className="text-xs">{k.at} místního času ({k.cz} v Praze)</span>}
                </div>
                <Countdown date={k.date} now={now} />
              </div>
              <div>
                <a href={k.url} target="_blank" rel="noreferrer" className="hover:underline" title="Zdroj termínu">{k.label} ↗</a>
              </div>
              {k.note && <div className="text-xs text-slate-500">{k.note}</div>}
              {k.ref && <div className="text-xs text-slate-400">v cyklu 2027: {k.ref}</div>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default function DatesTab() {
  const { catalog } = useData();
  const now = today();
  const unis = useMemo(() => new Map(catalog.universities.map((u) => [u.id, u])), [catalog]);

  // Vlastní termíny: uzávěrky programů v seznamech + nehotové úkoly s termínem.
  const mine = useMemo(() => {
    const out = [];
    for (const p of catalog.programs) {
      const where = `${unis.get(p.universityId)?.name} – ${p.name}`;
      if (p.listStage && p.applicationDeadline) out.push({ key: `p${p.id}`, date: p.applicationDeadline, text: `Uzávěrka: ${where}` });
      for (const t of p.tasks ?? []) if (t.dueDate && !t.done) out.push({ key: `t${t.id}`, date: t.dueDate, text: `${t.label} (${where})` });
    }
    for (const d of catalog.openDays ?? []) {
      if (d.planned && d.startDate) out.push({ key: `o${d.id}`, date: d.startDate, text: `Open day: ${unis.get(d.universityId)?.name}${d.label ? ` (${d.label})` : ''}` });
    }
    return out.sort((a, b) => a.date.localeCompare(b.date));
  }, [catalog, unis]);

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">
        Přihlášky pro školní rok {ENTRY_YEAR}/{String(ENTRY_YEAR + 1).slice(2)}. Oficiální termíny tohoto cyklu zatím nejsou zveřejněné –
        řádky označené „odhad“ vycházejí z letošního cyklu (odkaz vede na zdroj). Jakmile UCAS a CAO termíny vydají, ověřte je;
        některé kurzy mají navíc vlastní dřívější uzávěrku.
      </p>
      <div className="grid gap-4 lg:grid-cols-2">
        <KeyDates system="UCAS" title="UCAS – Anglie / UK" now={now} />
        <KeyDates system="CAO" title="CAO – Irsko" now={now} />
      </div>
      <div className="card space-y-2">
        <h3 className="font-semibold">Moje termíny</h3>
        {mine.length ? (
          <ul className="space-y-1 text-sm">
            {mine.map((m) => (
              <li key={m.key} className="flex items-center gap-3">
                <span className={`w-24 shrink-0 tabular-nums ${m.date < now ? 'font-medium text-red-600' : 'text-slate-600'}`}>{formatDate(m.date)}</span>
                <span className="flex-1">{m.text}</span>
                <Countdown date={m.date} now={now} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-slate-500">Zatím nic – zobrazí se uzávěrky programů v seznamech, úkoly s termínem z checklistu a open days, které jste si naplánovali.</p>
        )}
      </div>
    </div>
  );
}
