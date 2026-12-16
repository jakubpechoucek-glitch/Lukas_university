import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { daysUntil } from '@calc';
import { useData } from '../../context/DataContext';
import Modal from '../../components/Modal';
import { Countdown } from './DatesTab';
import { countryLabel } from '../../lib/format';

const COUNTRIES = ['GB', 'IE'];
const KINDS = { on_campus: 'na kampusu', online: 'online' };
const today = () => new Date().toISOString().slice(0, 10);

const fmt = (iso) => {
  const d = new Date(`${iso}T00:00:00Z`);
  const wd = new Intl.DateTimeFormat('cs-CZ', { weekday: 'short', timeZone: 'UTC' }).format(d);
  return `${wd} ${d.getUTCDate()}. ${d.getUTCMonth() + 1}. ${d.getUTCFullYear()}`;
};
const monthLabel = (iso) => new Intl.DateTimeFormat('cs-CZ', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`));

function OpenDayForm({ day, universities, onClose }) {
  const { saveOpenDay, deleteOpenDay } = useData();
  const [form, setForm] = useState(() => ({ kind: 'on_campus', universityId: '', startDate: '', periodText: '', label: '', url: '', note: '', ...day }));
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const text = (key, label, type = 'text') => (
    <label className="label">
      {label}
      <input type={type} className="input mt-1" value={form[key] ?? ''} onChange={(e) => set(key, e.target.value || null)} />
    </label>
  );

  async function save() {
    setBusy(true);
    try {
      await saveOpenDay({ ...form, universityId: Number(form.universityId) });
      toast.success('Termín uložen');
      onClose();
    } catch { /* hlášku ukázal DataContext */ } finally { setBusy(false); }
  }

  async function remove() {
    if (!window.confirm('Smazat tento termín?')) return;
    await deleteOpenDay(day.id);
    onClose();
  }

  return (
    <Modal
      title={day?.id ? 'Upravit open day' : 'Nový open day'}
      onClose={onClose}
      footer={(
        <>
          {day?.id && <button className="btn-danger mr-auto" onClick={remove}>Smazat</button>}
          <button className="btn-secondary" onClick={onClose}>Zrušit</button>
          <button className="btn-primary" disabled={busy || !form.universityId || (!form.startDate && !form.periodText)} onClick={save}>Uložit</button>
        </>
      )}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="label sm:col-span-2">
          Univerzita * (UK a Irsko)
          <select className="input mt-1" value={form.universityId} onChange={(e) => set('universityId', e.target.value)}>
            <option value="">– vyberte –</option>
            {universities.map((u) => <option key={u.id} value={u.id}>{u.name} ({u.country})</option>)}
          </select>
        </label>
        {text('startDate', 'Datum (když je známé)', 'date')}
        {text('periodText', 'Nebo očekávané období (např. červen 2027)')}
        <label className="label">
          Druh
          <select className="input mt-1" value={form.kind} onChange={(e) => set('kind', e.target.value)}>
            {Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        {text('label', 'Popis (kampus, fakulta…)')}
        <div className="sm:col-span-2">{text('url', 'Odkaz', 'url')}</div>
        <label className="label sm:col-span-2">
          Poznámka
          <textarea className="input mt-1" rows={2} value={form.note ?? ''} onChange={(e) => set('note', e.target.value)} />
        </label>
        {form.startDate && form.status !== 'confirmed' && <p className="text-xs text-slate-500 sm:col-span-2">Po uložení s datem se termín označí jako potvrzený.</p>}
      </div>
    </Modal>
  );
}

export default function OpenDaysTab() {
  const { catalog, setOpenDayPlanned, saveVisit } = useData();
  const [editing, setEditing] = useState(null);
  const [country, setCountry] = useState('');
  const [onlyMine, setOnlyMine] = useState(false);
  const now = today();

  const universities = useMemo(() => catalog.universities.filter((u) => COUNTRIES.includes(u.country)), [catalog]);
  const unis = useMemo(() => new Map(universities.map((u) => [u.id, u])), [universities]);
  const mine = useMemo(() => new Set(catalog.programs.filter((p) => p.listStage).map((p) => p.universityId)), [catalog]);
  const visitKeys = useMemo(() => new Set(catalog.visits.map((v) => `${v.universityId}|${v.visitDate}`)), [catalog]);

  const visible = catalog.openDays.filter((d) => {
    const u = unis.get(d.universityId);
    return u && (!country || u.country === country) && (!onlyMine || mine.has(d.universityId));
  });
  const dated = visible.filter((d) => d.startDate && d.startDate >= now).sort((a, b) => a.startDate.localeCompare(b.startDate));
  const waiting = visible.filter((d) => !d.startDate).sort((a, b) => (unis.get(a.universityId)?.name ?? '').localeCompare(unis.get(b.universityId)?.name ?? ''));

  const trip = catalog.openDays.filter((d) => d.planned && d.startDate && unis.has(d.universityId)).sort((a, b) => a.startDate.localeCompare(b.startDate));
  const clashes = new Set(trip.filter((d, i) => trip.some((o, j) => j !== i && o.startDate === d.startDate && o.universityId !== d.universityId)).map((d) => d.id));

  const byMonth = [];
  for (const d of dated) {
    const m = monthLabel(d.startDate);
    if (byMonth.at(-1)?.month !== m) byMonth.push({ month: m, items: [] });
    byMonth.at(-1).items.push(d);
  }

  const uniLine = (d) => {
    const u = unis.get(d.universityId);
    return (
      <>
        <span className="font-medium">{u?.name}</span>
        <span className="ml-2 text-xs text-slate-500">{countryLabel(u?.country)} · {u?.city}</span>
        {mine.has(d.universityId) && <span className="ml-2 rounded bg-cyan-100 px-1.5 py-0.5 text-xs text-cyan-800" title="Škola je v longlistu nebo shortlistu">můj seznam</span>}
      </>
    );
  };

  async function addVisit(d) {
    await saveVisit({ universityId: d.universityId, visitDate: d.startDate, kind: d.kind === 'online' ? 'online' : 'open_day' });
    toast.success('Přidáno do Návštěv jako plánovaná návštěva');
  }

  const planBox = (d) => (
    <label className="flex items-center gap-1.5 text-xs text-slate-600" title="Zařadit do plánu cesty">
      <input type="checkbox" className="h-4 w-4" checked={d.planned} onChange={(e) => setOpenDayPlanned(d.id, e.target.checked)} />
      plánuji
    </label>
  );

  return (
    <div className="space-y-5">
      <p className="text-sm text-slate-600">
        Open days v UK a Irsku podle stránek škol (stav prosinec 2026). Většina škol termíny na léto a podzim 2027 ještě nezveřejnila –
        ty jsou níže jako „očekávané“ s loňskými daty. Zaškrtnutím „plánuji“ si skládáte cestu; termíny se doplňují ručně, až je škola vydá.
      </p>

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <select className="input w-auto" value={country} onChange={(e) => setCountry(e.target.value)} aria-label="Země">
          <option value="">UK i Irsko</option>
          {COUNTRIES.map((c) => <option key={c} value={c}>{countryLabel(c)}</option>)}
        </select>
        <label className="flex items-center gap-1.5 text-slate-600">
          <input type="checkbox" checked={onlyMine} onChange={(e) => setOnlyMine(e.target.checked)} />
          jen školy z mých seznamů
        </label>
        <button className="btn-primary ml-auto" onClick={() => setEditing({})}>+ Open day</button>
      </div>

      {/* PLÁN CESTY */}
      <section className="card space-y-2 border-l-4 border-l-cyan-500">
        <h3 className="font-semibold">Plán cesty</h3>
        {trip.length ? (
          <ol className="space-y-1.5 text-sm">
            {trip.map((d, i) => {
              const gap = i > 0 ? daysUntil(d.startDate, trip[i - 1].startDate) : null;
              const u = unis.get(d.universityId);
              const prev = i > 0 ? unis.get(trip[i - 1].universityId) : null;
              const hop = prev && prev.country !== u.country && gap !== null && gap <= 3;
              return (
                <li key={d.id}>
                  {gap !== null && (
                    <div className="mb-1 ml-1 border-l-2 border-dashed border-slate-300 pl-3 text-xs text-slate-400">
                      {gap === 0 ? 'ten samý den' : `+${gap} ${gap === 1 ? 'den' : gap < 5 ? 'dny' : 'dní'}`}
                      {hop && ' · přesun mezi UK a Irskem'}
                    </div>
                  )}
                  <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border px-3 py-2 ${clashes.has(d.id) ? 'border-red-300 bg-red-50' : 'border-slate-200'}`}>
                    <span className="w-32 shrink-0 tabular-nums font-semibold">{fmt(d.startDate)}</span>
                    <span className="flex-1">{uniLine(d)}{d.label && <span className="ml-2 text-xs text-slate-500">{d.label}</span>}</span>
                    {clashes.has(d.id) && <span className="text-xs font-semibold text-red-700">⚠️ stejný den jako jiná škola</span>}
                    <Countdown date={d.startDate} now={now} />
                    <button
                      className="text-xs text-cyan-700 hover:underline disabled:cursor-default disabled:text-slate-400 disabled:no-underline"
                      disabled={visitKeys.has(`${d.universityId}|${d.startDate}`)}
                      onClick={() => addVisit(d)}
                      title="Vytvoří plánovanou návštěvu v záložce Návštěvy"
                    >
                      {visitKeys.has(`${d.universityId}|${d.startDate}`) ? 'v Návštěvách' : '→ do Návštěv'}
                    </button>
                    <button className="text-slate-300 hover:text-red-600" onClick={() => setOpenDayPlanned(d.id, false)} aria-label="Vyřadit z plánu">✕</button>
                  </div>
                </li>
              );
            })}
          </ol>
        ) : (
          <p className="text-sm text-slate-500">Zatím prázdné – u termínů níže zaškrtněte „plánuji“. Např. na začátek června 2027 vychází Exeter (4.–5. 6.), Leeds (11.–12. 6.) a o týden později dvojice Birmingham / Liverpool (25.–26. 6., stejné dny – vybrat jednu).</p>
        )}
      </section>

      {/* POTVRZENÉ TERMÍNY */}
      <section className="space-y-3">
        <h3 className="font-semibold">Zveřejněné termíny</h3>
        {byMonth.map(({ month, items }) => (
          <div key={month} className="card space-y-1 p-0">
            <div className="rounded-t-xl bg-slate-50 px-4 py-2 text-sm font-semibold capitalize">{month}</div>
            <ul className="divide-y divide-slate-100">
              {items.map((d) => (
                <li key={d.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 text-sm">
                  <span className="w-32 shrink-0 tabular-nums">{fmt(d.startDate)}</span>
                  <span className="min-w-[14rem] flex-1">
                    {uniLine(d)}
                    <div className="text-xs text-slate-500">
                      {[d.label, KINDS[d.kind], d.note].filter(Boolean).join(' · ')}
                    </div>
                  </span>
                  {d.status === 'expected' && <span className="rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-800">ověřit</span>}
                  {d.url && <a href={d.url} target="_blank" rel="noreferrer" className="text-xs text-cyan-700 hover:underline">zdroj ↗</a>}
                  {planBox(d)}
                  <button className="text-xs text-slate-400 hover:text-slate-700" onClick={() => setEditing(d)}>upravit</button>
                </li>
              ))}
            </ul>
          </div>
        ))}
        {!byMonth.length && <div className="card text-center text-slate-500">Žádné zveřejněné budoucí termíny pro zvolený filtr.</div>}
      </section>

      {/* OČEKÁVANÉ */}
      <section className="space-y-2">
        <h3 className="font-semibold">Čekáme na termín ({waiting.length})</h3>
        <p className="text-xs text-slate-500">Škola zatím konkrétní den nezveřejnila. Až to udělá, klikněte na „doplnit datum“ – řádek se změní na potvrzený a půjde ho plánovat.</p>
        <div className="card overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr><th className="px-3 py-2">Univerzita</th><th className="px-3 py-2">Očekává se</th><th className="px-3 py-2">Poznámka</th><th /></tr>
            </thead>
            <tbody>
              {waiting.map((d) => (
                <tr key={d.id} className="border-t border-slate-100 align-top">
                  <td className="px-3 py-2">{uniLine(d)}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{d.periodText}{d.kind === 'online' && !/online/.test(d.periodText ?? '') && ' (online)'}</td>
                  <td className="px-3 py-2 text-xs text-slate-500">{d.note}</td>
                  <td className="px-3 py-2 text-right whitespace-nowrap">
                    {d.url && <a href={d.url} target="_blank" rel="noreferrer" className="mr-3 text-xs text-cyan-700 hover:underline">stránka školy ↗</a>}
                    <button className="text-xs text-cyan-700 hover:underline" onClick={() => setEditing(d)}>doplnit datum</button>
                  </td>
                </tr>
              ))}
              {!waiting.length && <tr><td colSpan={4} className="px-3 py-4 text-center text-slate-500">Nic nečeká.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      {editing && <OpenDayForm day={editing} universities={universities} onClose={() => setEditing(null)} />}
    </div>
  );
}
