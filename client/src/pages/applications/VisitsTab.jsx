import { useState } from 'react';
import toast from 'react-hot-toast';
import { useData } from '../../context/DataContext';
import Modal from '../../components/Modal';
import { countryLabel, formatDate } from '../../lib/format';

const KINDS = { open_day: 'Open day', online: 'Online', visit: 'Osobní návštěva', other: 'Jiné' };
const COUNTRIES = ['GB', 'IE'];
const stars = (n) => (n ? '★'.repeat(n) + '☆'.repeat(5 - n) : '');

function VisitForm({ visit, universities, onClose }) {
  const { saveVisit, deleteVisit } = useData();
  const [form, setForm] = useState(() => ({ kind: 'open_day', visitDate: '', universityId: '', ...visit }));
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const area = (key, label, rows = 2) => (
    <label className="label">
      {label}
      <textarea className="input mt-1" rows={rows} value={form[key] ?? ''} onChange={(e) => set(key, e.target.value)} />
    </label>
  );

  async function save() {
    setBusy(true);
    try {
      await saveVisit({ ...form, universityId: Number(form.universityId), rating: form.rating || null });
      toast.success('Návštěva uložena');
      onClose();
    } catch { /* hlášku ukázal DataContext */ } finally { setBusy(false); }
  }

  async function remove() {
    if (!window.confirm('Smazat poznámky z této návštěvy?')) return;
    await deleteVisit(visit.id);
    onClose();
  }

  return (
    <Modal
      title={visit?.id ? 'Upravit návštěvu' : 'Nová návštěva'}
      onClose={onClose}
      footer={(
        <>
          {visit?.id && <button className="btn-danger mr-auto" onClick={remove}>Smazat</button>}
          <button className="btn-secondary" onClick={onClose}>Zrušit</button>
          <button className="btn-primary" disabled={busy || !form.universityId} onClick={save}>Uložit</button>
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
        <label className="label">
          Datum (budoucí = plánováno)
          <input type="date" className="input mt-1" value={form.visitDate ?? ''} onChange={(e) => set('visitDate', e.target.value || null)} />
        </label>
        <label className="label">
          Druh
          <select className="input mt-1" value={form.kind} onChange={(e) => set('kind', e.target.value)}>
            {Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className="label">
          Celkový dojem
          <select className="input mt-1" value={form.rating ?? ''} onChange={(e) => set('rating', e.target.value ? Number(e.target.value) : null)}>
            <option value="">–</option>
            {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{stars(n)} ({n}/5)</option>)}
          </select>
        </label>
        <div className="hidden sm:block" />
        {area('pros', 'Co se líbilo')}
        {area('cons', 'Co se nelíbilo')}
        <div className="sm:col-span-2">{area('notes', 'Poznámky (kampus, ubytování, lidé, výuka…)', 4)}</div>
        <div className="sm:col-span-2">{area('followUp', 'Na co se ještě zeptat / co dořešit')}</div>
      </div>
    </Modal>
  );
}

export default function VisitsTab() {
  const { catalog } = useData();
  const [editing, setEditing] = useState(null);
  const universities = catalog.universities.filter((u) => COUNTRIES.includes(u.country));
  const unis = new Map(universities.map((u) => [u.id, u]));
  const today = new Date().toISOString().slice(0, 10);
  const planned = catalog.visits.filter((v) => v.visitDate && v.visitDate > today).sort((a, b) => a.visitDate.localeCompare(b.visitDate));
  const done = catalog.visits.filter((v) => !(v.visitDate && v.visitDate > today));

  // Školy ze seznamů, kde návštěva zatím chybí – s informací o open days z katalogu.
  const visited = new Set(catalog.visits.map((v) => v.universityId));
  const todo = universities.filter((u) => !visited.has(u.id) && catalog.programs.some((p) => p.universityId === u.id && p.listStage));
  const openDays = (u) => catalog.programs.find((p) => p.universityId === u.id && p.openDays)?.openDays;

  const card = (v) => {
    const u = unis.get(v.universityId);
    return (
      <button key={v.id} onClick={() => setEditing(v)} className="card block w-full space-y-1 text-left hover:shadow-md">
        <div className="flex flex-wrap items-baseline gap-2">
          <span className="font-semibold">{u?.name}</span>
          <span className="text-xs text-slate-500">{countryLabel(u?.country)} · {KINDS[v.kind]}{v.visitDate ? ` · ${formatDate(v.visitDate)}` : ''}</span>
          <span className="ml-auto text-amber-500" aria-label={`${v.rating ?? 0} z 5`}>{stars(v.rating)}</span>
        </div>
        {v.pros && <div className="text-sm"><span className="text-emerald-700">＋</span> {v.pros}</div>}
        {v.cons && <div className="text-sm"><span className="text-red-600">－</span> {v.cons}</div>}
        {v.notes && <div className="whitespace-pre-line text-sm text-slate-600">{v.notes}</div>}
        {v.followUp && <div className="text-sm text-cyan-800">❓ {v.followUp}</div>}
      </button>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-slate-600">Poznámky z open days a návštěv – jen univerzity v Anglii/UK a Irsku.</p>
        <button className="btn-primary" onClick={() => setEditing({})}>+ Návštěva</button>
      </div>

      {planned.length > 0 && (
        <section className="space-y-2">
          <h3 className="font-semibold">Plánované</h3>
          {planned.map(card)}
        </section>
      )}

      <section className="space-y-2">
        <h3 className="font-semibold">Absolvované</h3>
        {done.length ? done.map(card) : <div className="card text-center text-slate-500">Zatím žádné poznámky z návštěv.</div>}
      </section>

      {todo.length > 0 && (
        <section className="card space-y-2">
          <h3 className="font-semibold">Ze seznamů bez návštěvy</h3>
          <ul className="space-y-1 text-sm">
            {todo.map((u) => (
              <li key={u.id} className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{u.name}</span>
                <span className="text-xs text-slate-500">{openDays(u) ? `open days: ${openDays(u)}` : 'open days nezadány'}</span>
                <button className="ml-auto text-xs text-cyan-700 hover:underline" onClick={() => setEditing({ universityId: u.id })}>Přidat návštěvu</button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {editing && <VisitForm visit={editing} universities={universities} onClose={() => setEditing(null)} />}
    </div>
  );
}
