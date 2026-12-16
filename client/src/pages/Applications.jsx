import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { narrowingWarnings } from '@calc';
import { useData, useEvaluation } from '../context/DataContext';
import { useLists } from '../lib/lists';
import StatusBadge from '../components/StatusBadge';
import PageHeader from '../components/PageHeader';
import { FieldChip } from '../lib/theme';
import { OFFER_STATUSES, PROGRAM_STATUSES, UCAS_CHOICE_LABELS, countryLabel, formatDate } from '../lib/format';

const CATEGORY_CLS = {
  Reach: 'bg-rose-50 text-rose-700',
  Target: 'bg-amber-50 text-amber-700',
  Likely: 'bg-emerald-50 text-emerald-700',
};

function Category({ value }) {
  if (!value) return null;
  return <span className={`rounded px-1.5 py-0.5 text-xs font-medium ${CATEGORY_CLS[value] ?? 'bg-slate-100 text-slate-600'}`}>{value}</span>;
}

/** Počítadlo využití limitu (UK 3/5) s pruhem. */
function Meter({ label, count, limit }) {
  const full = count >= limit;
  return (
    <div className="card flex-1 space-y-2 py-4">
      <div className="flex items-baseline justify-between">
        <span className="text-sm font-medium text-slate-700">{label}</span>
        <span className={`text-2xl font-semibold tabular-nums ${count > limit ? 'text-red-600' : full ? 'text-cyan-700' : 'text-slate-900'}`}>
          {count}<span className="text-base text-slate-400"> / {limit}</span>
        </span>
      </div>
      <div className="flex gap-1">
        {Array.from({ length: limit }, (_, i) => (
          <span key={i} className={`h-2 flex-1 rounded-full ${i < count ? (count > limit ? 'bg-red-500' : 'bg-cyan-500') : 'bg-slate-100'}`} />
        ))}
      </div>
      <div className="text-xs text-slate-500">{full ? 'Limit je vyčerpán.' : `Ještě ${limit - count} volných.`}</div>
    </div>
  );
}

export default function Applications() {
  const { catalog, activeScenario, updateProgramField } = useData();
  const evaluation = useEvaluation(activeScenario);
  const { usage, groups, groupOf, shortlistBlocker, setStage, setChoice } = useLists();

  const unis = useMemo(() => new Map(catalog.universities.map((u) => [u.id, u])), [catalog]);
  const fields = useMemo(() => new Map(catalog.fields.map((f) => [f.id, f])), [catalog]);

  const byRank = (a, b) => (unis.get(a.universityId)?.worldRankSort ?? 9999) - (unis.get(b.universityId)?.worldRankSort ?? 9999)
    || (a.priority ?? 9999) - (b.priority ?? 9999);
  const longlist = catalog.programs.filter((p) => p.listStage === 'longlist').sort(byRank);
  const shortlist = catalog.programs.filter((p) => p.listStage === 'shortlist').sort(byRank);

  const shortlistBy = (key) => shortlist.filter((p) => (groupOf(p) ?? 'OTHER') === key);
  const ucas = shortlistBy('UCAS');

  // Zúžení UCAS: firm + insurance, zbytek nabídek se odmítne.
  const firm = ucas.find((p) => p.ucasChoice === 'firm');
  const insurance = ucas.find((p) => p.ucasChoice === 'insurance');
  const warnings = narrowingWarnings(ucas.map((p) => ({ id: p.id, choice: p.ucasChoice, margin: evaluation.get(p.id)?.margin })));
  const toDecline = ucas.filter((p) => !p.ucasChoice && OFFER_STATUSES.includes(p.status));
  const waiting = ucas.filter((p) => !p.ucasChoice && ['applying', 'applied'].includes(p.status));
  const name = (p) => `${unis.get(p.universityId)?.name} – ${p.name}`;

  const row = (p, actions) => {
    const u = unis.get(p.universityId);
    const r = evaluation.get(p.id);
    return (
      <tr key={p.id} className="border-t border-slate-100 align-top">
        <td className="px-3 py-2">
          <div className="font-medium text-slate-900">{u?.name}</div>
          <div className="text-xs text-slate-500">{countryLabel(u?.country)} · {u?.city}</div>
        </td>
        <td className="px-3 py-2">
          <div>{p.name}</div>
          <div className="mt-1"><FieldChip name={fields.get(p.fieldId)?.name} /></div>
        </td>
        <td className="px-3 py-2 whitespace-nowrap"><StatusBadge result={r} /> <Category value={r?.category} /></td>
        <td className="px-3 py-2 whitespace-nowrap text-xs text-slate-600">{p.applicationDeadline ? formatDate(p.applicationDeadline) : '–'}</td>
        <td className="px-3 py-2">
          <select
            aria-label="Stav přihlášky"
            className="rounded border border-slate-200 bg-white px-1 py-0.5 text-xs text-slate-700"
            value={p.status}
            onChange={(e) => updateProgramField(p.id, { status: e.target.value })}
          >
            {Object.entries(PROGRAM_STATUSES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </td>
        <td className="px-3 py-2 text-right whitespace-nowrap">{actions}</td>
      </tr>
    );
  };

  const head = (
    <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
      <tr>
        <th className="px-3 py-2">Univerzita</th>
        <th className="px-3 py-2">Program</th>
        <th className="px-3 py-2">Dosažitelnost</th>
        <th className="px-3 py-2">Uzávěrka</th>
        <th className="px-3 py-2">Stav</th>
        <th />
      </tr>
    </thead>
  );

  const linkBtn = 'rounded px-2 py-1 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-40';

  const shortlistTable = (key, label, limitInfo) => {
    const items = shortlistBy(key);
    if (!items.length && key === 'OTHER') return null;
    return (
      <section key={key} className="space-y-2">
        <div className="flex flex-wrap items-baseline gap-2">
          <h3 className="font-semibold">{label}</h3>
          {limitInfo && <span className="text-sm text-slate-500">{limitInfo}</span>}
          {key === 'UCAS' && items.length > 0 && (
            <span className="ml-auto flex gap-1 text-xs">
              {['Reach', 'Target', 'Likely'].map((c) => (
                <span key={c} className={`rounded px-1.5 py-0.5 ${CATEGORY_CLS[c]}`}>{c} {items.filter((p) => evaluation.get(p.id)?.category === c).length}</span>
              ))}
            </span>
          )}
        </div>
        <div className="card overflow-x-auto p-0">
          <table className="w-full text-sm">
            {head}
            <tbody>
              {items.map((p) => row(p, (
                <>
                  <button className={`${linkBtn} text-sky-700 hover:bg-sky-50`} onClick={() => setStage(p, 'longlist')}>← Longlist</button>
                  <button className={`${linkBtn} text-slate-500 hover:bg-slate-100`} onClick={() => setStage(p, null)}>Odebrat</button>
                </>
              )))}
              {!items.length && <tr><td colSpan={6} className="px-3 py-4 text-center text-slate-500">Zatím nic v shortlistu.</td></tr>}
            </tbody>
          </table>
        </div>
        {key === 'UCAS' && items.length > 0 && !items.some((p) => evaluation.get(p.id)?.category === 'Likely') && (
          <p className="text-xs text-amber-700">⚠️ V UCAS shortlistu není žádná „Likely“ volba – vhodná je aspoň jedna jistější možnost (insurance).</p>
        )}
      </section>
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        subtitle={(
          <>
            Longlist = školy, které zvažuji. Shortlist = finální přihlášky. Dosažitelnost podle scénáře „{activeScenario?.name}“.
            Programy se přidávají v <Link to="/katalog" className="text-cyan-700 hover:underline">Katalogu</Link>.
          </>
        )}
      />

      <div className="flex flex-col gap-4 sm:flex-row">
        {Object.entries(groups).map(([g, def]) => <Meter key={g} label={`${def.label} – shortlist`} count={usage[g].count} limit={def.limit} />)}
        <div className="card flex-1 space-y-1 py-4">
          <div className="text-sm font-medium text-slate-700">Longlist</div>
          <div className="text-2xl font-semibold tabular-nums">{longlist.length}</div>
          <div className="text-xs text-slate-500">bez limitu · shortlist celkem {shortlist.length}</div>
        </div>
      </div>

      {/* LONGLIST */}
      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Longlist</h2>
        <div className="card overflow-x-auto p-0">
          <table className="w-full text-sm">
            {head}
            <tbody>
              {longlist.map((p) => {
                const blocker = shortlistBlocker(p);
                return row(p, (
                  <>
                    <button
                      className={`${linkBtn} text-cyan-700 hover:bg-cyan-50`}
                      disabled={!!blocker}
                      title={blocker ?? 'Přesunout do shortlistu'}
                      onClick={() => setStage(p, 'shortlist')}
                    >
                      Shortlist →
                    </button>
                    <button className={`${linkBtn} text-slate-500 hover:bg-slate-100`} onClick={() => setStage(p, null)}>Odebrat</button>
                  </>
                ));
              })}
              {!longlist.length && (
                <tr><td colSpan={6} className="px-3 py-6 text-center text-slate-500">Longlist je prázdný – v Katalogu nastavte u programů sloupec „Seznam“.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* SHORTLIST */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Shortlist</h2>
        {shortlistTable('UCAS', groups.UCAS.label, `nejvýš ${groups.UCAS.limit} voleb celkem (UCAS neřeší školu, ale kurz)`)}
        {shortlistTable('CAO', groups.CAO.label, `nejvýš ${groups.CAO.limit} voleb`)}
        {shortlistTable('OTHER', 'Ostatní země', 'bez limitu')}
      </section>

      {/* ZÚŽENÍ UCAS */}
      {ucas.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Zúžení UCAS: firm a insurance</h2>
          <p className="text-sm text-slate-600">
            Jakmile dorazí nabídky, vyberete z nich <b>jednu firm</b> (první volba – přijmete ji, když splníte podmínky) a
            volitelně <b>jednu insurance</b> (záloha s nižšími požadavky pro případ, že firm nevyjde). Všechny ostatní nabídky se odmítnou.
          </p>
          <div className="card overflow-x-auto p-0">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr><th className="px-3 py-2">Program</th><th className="px-3 py-2">Stav</th><th className="px-3 py-2">Dosažitelnost</th><th className="px-3 py-2 text-center">Volba</th></tr>
              </thead>
              <tbody>
                {ucas.map((p) => {
                  const r = evaluation.get(p.id);
                  const closed = ['rejected', 'dropped'].includes(p.status);
                  const hasOffer = OFFER_STATUSES.includes(p.status);
                  return (
                    <tr key={p.id} className={`border-t border-slate-100 ${closed ? 'text-slate-400 line-through' : ''}`}>
                      <td className="px-3 py-2">{name(p)}</td>
                      <td className="px-3 py-2 text-xs no-underline">
                        {PROGRAM_STATUSES[p.status]}
                        {!hasOffer && !closed && <span className="ml-1 text-slate-400">(čeká na nabídku)</span>}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap"><StatusBadge result={r} /> <Category value={r?.category} /></td>
                      <td className="px-3 py-2 text-center whitespace-nowrap">
                        {Object.entries(UCAS_CHOICE_LABELS).map(([k, label]) => (
                          <button
                            key={k}
                            disabled={closed}
                            onClick={() => setChoice(p, p.ucasChoice === k ? null : k)}
                            className={`mx-0.5 rounded-full border px-3 py-1 text-xs font-medium disabled:opacity-40 ${p.ucasChoice === k
                              ? 'border-cyan-600 bg-cyan-600 text-white'
                              : 'border-slate-200 bg-white text-slate-600 hover:bg-cyan-50'}`}
                          >
                            {label}
                          </button>
                        ))}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="card py-3">
              <div className="text-xs uppercase tracking-wide text-slate-500">Firm</div>
              <div className="font-medium">{firm ? name(firm) : <span className="text-slate-400">nevybráno</span>}</div>
            </div>
            <div className="card py-3">
              <div className="text-xs uppercase tracking-wide text-slate-500">Insurance</div>
              <div className="font-medium">{insurance ? name(insurance) : <span className="text-slate-400">nevybráno</span>}</div>
            </div>
            <div className="card py-3">
              <div className="text-xs uppercase tracking-wide text-slate-500">Odmítnout (decline)</div>
              {toDecline.length
                ? <ul className="text-sm">{toDecline.map((p) => <li key={p.id}>{name(p)}</li>)}</ul>
                : <span className="text-slate-400">{waiting.length ? `čeká se na ${waiting.length} odpovědí` : 'nic'}</span>}
            </div>
          </div>

          {warnings.map((w) => <p key={w} className="text-sm text-amber-700">⚠️ {w}</p>)}
          {firm && !warnings.length && !insurance && <p className="text-sm text-slate-500">Insurance je volitelná, ale doporučená – vyberte jistější volbu než firm.</p>}
        </section>
      )}
    </div>
  );
}
