import { useSearchParams } from 'react-router-dom';
import PageHeader from '../components/PageHeader';
import ListsTab from './applications/ListsTab';
import DatesTab from './applications/DatesTab';
import ChecklistTab from './applications/ChecklistTab';
import VisitsTab from './applications/VisitsTab';
import OpenDaysTab from './applications/OpenDaysTab';

const TABS = [
  { id: 'seznamy', label: 'Seznamy', Component: ListsTab },
  { id: 'terminy', label: 'Termíny', Component: DatesTab },
  { id: 'checklist', label: 'Checklist', Component: ChecklistTab },
  { id: 'open-days', label: 'Open days', Component: OpenDaysTab },
  { id: 'navstevy', label: 'Návštěvy', Component: VisitsTab },
];

export default function Applications() {
  const [params, setParams] = useSearchParams();
  const active = TABS.find((t) => t.id === params.get('tab')) ?? TABS[0];
  const { Component } = active;
  return (
    <div className="space-y-5">
      <PageHeader subtitle="Longlist, shortlist, termíny UCAS a CAO, checklist k přihlášce, open days a plán cesty a poznámky z návštěv (UK a Irsko)." />
      <div className="flex gap-1 overflow-x-auto border-b border-slate-200">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setParams(t.id === TABS[0].id ? {} : { tab: t.id }, { replace: true })}
            className={`-mb-px whitespace-nowrap border-b-2 px-4 py-2 text-sm ${t.id === active.id ? 'border-cyan-600 font-semibold text-cyan-800' : 'border-transparent text-slate-600 hover:text-slate-900'}`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <Component />
    </div>
  );
}
