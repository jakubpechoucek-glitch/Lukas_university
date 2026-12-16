import { useState } from 'react';
import { useData } from '../../context/DataContext';
import { groupForCountry } from '@calc';
import { formatDate } from '../../lib/format';

function AddTask({ onAdd }) {
  const [label, setLabel] = useState('');
  const submit = (e) => {
    e.preventDefault();
    if (!label.trim()) return;
    onAdd(label.trim());
    setLabel('');
  };
  return (
    <form onSubmit={submit} className="flex gap-2 pt-2">
      <input className="input" placeholder="Nový úkol…" value={label} onChange={(e) => setLabel(e.target.value)} />
      <button className="btn-secondary whitespace-nowrap" disabled={!label.trim()}>+ Přidat</button>
    </form>
  );
}

function ProgramChecklist({ program, university }) {
  const { createTask, updateTask, deleteTask, addDefaultTasks } = useData();
  const tasks = program.tasks ?? [];
  const done = tasks.filter((t) => t.done).length;
  const pct = tasks.length ? Math.round((done / tasks.length) * 100) : 0;
  const today = new Date().toISOString().slice(0, 10);
  return (
    <details open={done < tasks.length} className="card p-0">
      <summary className="flex cursor-pointer flex-wrap items-center gap-3 px-4 py-3">
        <span className="font-semibold">{university?.name}</span>
        <span className="text-sm text-slate-600">{program.name}</span>
        {program.ucasChoice && <span className="rounded bg-cyan-100 px-1.5 py-0.5 text-xs font-semibold uppercase text-cyan-800">{program.ucasChoice}</span>}
        <span className="ml-auto flex items-center gap-2 text-xs text-slate-500">
          <span className="h-2 w-24 overflow-hidden rounded-full bg-slate-100"><span className="block h-full bg-cyan-500" style={{ width: `${pct}%` }} /></span>
          <span className="tabular-nums">{done}/{tasks.length}</span>
        </span>
      </summary>
      <div className="border-t border-slate-100 px-4 py-3">
        <ul className="space-y-1">
          {tasks.map((t) => (
            <li key={t.id} className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="h-4 w-4" checked={t.done} onChange={(e) => updateTask(program.id, t.id, { done: e.target.checked })} aria-label={t.label} />
              <span className={`flex-1 ${t.done ? 'text-slate-400 line-through' : ''}`}>{t.label}</span>
              <input
                type="date" aria-label="Termín" value={t.dueDate ?? ''}
                className={`rounded border border-transparent bg-transparent px-1 py-0.5 text-xs hover:border-slate-200 ${t.dueDate && t.dueDate < today && !t.done ? 'text-red-600' : 'text-slate-500'}`}
                onChange={(e) => updateTask(program.id, t.id, { dueDate: e.target.value || null })}
                title={t.dueDate ? formatDate(t.dueDate) : 'Přidat termín'}
              />
              <button className="text-slate-300 hover:text-red-600" onClick={() => deleteTask(program.id, t.id)} aria-label="Smazat úkol">✕</button>
            </li>
          ))}
        </ul>
        <AddTask onAdd={(label) => createTask(program.id, { label })} />
        <button className="mt-2 text-xs text-cyan-700 hover:underline" onClick={() => addDefaultTasks(program.id)}>Doplnit chybějící výchozí úkoly</button>
      </div>
    </details>
  );
}

export default function ChecklistTab() {
  const { catalog } = useData();
  const unis = new Map(catalog.universities.map((u) => [u.id, u]));
  const shortlist = catalog.programs.filter((p) => p.listStage === 'shortlist');
  const order = { UCAS: 0, CAO: 1 };
  const sorted = [...shortlist].sort((a, b) => (order[groupForCountry(unis.get(a.universityId)?.country)] ?? 2) - (order[groupForCountry(unis.get(b.universityId)?.country)] ?? 2));
  const total = shortlist.reduce((n, p) => n + (p.tasks?.length ?? 0), 0);
  const done = shortlist.reduce((n, p) => n + (p.tasks?.filter((t) => t.done).length ?? 0), 0);

  if (!shortlist.length) {
    return <div className="card text-center text-slate-500">Checklist se založí automaticky, jakmile program přesunete do shortlistu.</div>;
  }
  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-600">Hotovo <b className="tabular-nums">{done}/{total}</b> úkolů napříč {shortlist.length} přihláškami. Výchozí úkoly se liší pro UCAS, CAO a ostatní země; můžete je upravit, přidat vlastní i termíny.</p>
      {sorted.map((p) => <ProgramChecklist key={p.id} program={p} university={unis.get(p.universityId)} />)}
    </div>
  );
}
