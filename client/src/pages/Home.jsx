import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { evaluateProgram } from '@calc';
import { useAuth } from '../context/AuthContext';
import { useData, scenarioSubjects, scenarioTotals, useEvaluation } from '../context/DataContext';
import { STATUS_META, PROGRAM_STATUSES, formatDate, scoreText } from '../lib/format';
import PageHeader from '../components/PageHeader';
import { subjectAverage, fmtAvg } from '../lib/averages';
import { roundGrade } from '@calc';
import { FieldChip, SECTIONS } from '../lib/theme';
import { useLists } from '../lib/lists';

const [, CATALOG, PREDICTION, SUBJECTS] = SECTIONS;
const APPLICATIONS = SECTIONS.find((s) => s.to === '/prihlasky');

function CardTitle({ section, children }) {
  const SectionIcon = section.icon;
  return (
    <div className={`mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide ${section.text}`}>
      <SectionIcon className="h-4 w-4" />{children}
    </div>
  );
}

/** Blok s aktuálními váženými průměry všech předmětů. */
function AveragesCard({ student, activeScenario }) {
  const avgScenario = student.scenarios.find((s) => s.source === 'averages');
  const avgTotals = avgScenario ? scenarioTotals(student.subjects, avgScenario) : null;
  return (
    <Link to="/predmety" className="card block border-l-4 border-l-emerald-500 hover:shadow-md">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <CardTitle section={SUBJECTS}>Vážené průměry</CardTitle>
        {avgTotals && (
          <div className="text-right text-xs text-slate-500">
            IB podle průměrů <span className="text-lg font-semibold tabular-nums text-emerald-700">{scoreText(avgTotals)}</span> / 45
            {!avgTotals.coreKnown && <div className="text-amber-700" title="Univerzity počítají celkové skóre včetně TOK+EE (až +3 b.)">bez TOK+EE (0–3 b.)</div>}
          </div>
        )}
      </div>
      <table className="w-full text-sm">
        <thead className="text-xs text-slate-500">
          <tr>
            <th className="py-1 text-left font-normal">Předmět</th>
            <th className="w-1/3 py-1 font-normal" />
            <th className="py-1 text-right font-normal">Průměr</th>
            <th className="py-1 text-center font-normal">Známka</th>
            <th className="hidden py-1 text-center font-normal sm:table-cell" title={`Predikce ve scénáři „${activeScenario?.name}“`}>Predikce</th>
          </tr>
        </thead>
        <tbody>
          {student.subjects.map((s) => {
            const avg = subjectAverage(student.assessments, s.id);
            const grade = roundGrade(avg);
            const predicted = activeScenario?.grades?.[s.id];
            const diff = grade !== null && predicted !== null && predicted !== undefined ? grade - predicted : null;
            return (
              <tr key={s.id} className="border-t border-slate-100">
                <td className="py-1.5 pr-2">
                  <span className="mr-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-xs font-medium text-slate-600">{s.level}</span>
                  {s.displayName}
                </td>
                <td className="py-1.5 pr-3">
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    {avg !== null && <div className="h-full rounded-full bg-emerald-500" style={{ width: `${(avg / 7) * 100}%` }} />}
                  </div>
                </td>
                <td className="py-1.5 text-right tabular-nums text-slate-600">{fmtAvg(avg)}</td>
                <td className="py-1.5 text-center">
                  {grade !== null
                    ? <span className="inline-block min-w-[2rem] rounded bg-emerald-100 px-1.5 py-0.5 font-bold tabular-nums text-emerald-800">{grade}</span>
                    : <span className="text-slate-400">–</span>}
                </td>
                <td className="hidden py-1.5 text-center tabular-nums sm:table-cell">
                  {predicted ?? '–'}
                  {diff !== null && diff !== 0 && (
                    <span className={`ml-1 text-xs font-semibold ${diff > 0 ? 'text-emerald-600' : 'text-red-600'}`} title="Průměr oproti predikci">
                      {diff > 0 ? `▲${diff}` : `▼${-diff}`}
                    </span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Link>
  );
}

/** Longlist, shortlist s limity a vybrané firm / insurance. */
function ListsCard({ catalog }) {
  const { usage, groups } = useLists();
  const longlist = catalog.programs.filter((p) => p.listStage === 'longlist').length;
  const label = (p) => p && `${catalog.universities.find((u) => u.id === p.universityId)?.name} – ${p.name}`;
  const firm = label(catalog.programs.find((p) => p.ucasChoice === 'firm'));
  const insurance = label(catalog.programs.find((p) => p.ucasChoice === 'insurance'));
  return (
    <Link to="/prihlasky" className="card block border-l-4 border-l-cyan-500 hover:shadow-md">
      <CardTitle section={APPLICATIONS}>Longlist a shortlist</CardTitle>
      <div className="flex flex-wrap gap-x-8 gap-y-2 text-sm">
        <div><div className="text-2xl font-semibold tabular-nums">{longlist}</div><div className="text-xs text-slate-500">longlist</div></div>
        {Object.entries(groups).map(([g, def]) => (
          <div key={g}>
            <div className="text-2xl font-semibold tabular-nums">{usage[g].count}<span className="text-base text-slate-400"> / {def.limit}</span></div>
            <div className="text-xs text-slate-500">{def.label}</div>
          </div>
        ))}
        <dl className="grid grid-cols-[auto_1fr] items-baseline gap-x-2 text-xs">
          <dt className="text-slate-500">Firm</dt><dd>{firm ?? '–'}</dd>
          <dt className="text-slate-500">Insurance</dt><dd>{insurance ?? '–'}</dd>
        </dl>
      </div>
    </Link>
  );
}

function countMeets(programs, subjects, totals) {
  return programs.filter((p) => evaluateProgram(p, subjects, totals).status === 'meets').length;
}

export default function Home() {
  const { user } = useAuth();
  const { catalog, student, activeScenario } = useData();
  const evaluation = useEvaluation(activeScenario);

  // Co by udělalo zlepšení jednoho předmětu o 1 známku (nebo TOK+EE o 1 bod).
  const whatIf = useMemo(() => {
    if (!catalog || !student || !activeScenario) return [];
    const base = scenarioSubjects(student.subjects, activeScenario);
    const baseTotals = scenarioTotals(student.subjects, activeScenario);
    const baseCount = countMeets(catalog.programs, base, baseTotals);
    const options = student.subjects
      .filter((s) => (activeScenario.grades[s.id] ?? 0) < 7 && activeScenario.grades[s.id] !== null && activeScenario.grades[s.id] !== undefined)
      .map((s) => {
        const sc = { ...activeScenario, grades: { ...activeScenario.grades, [s.id]: activeScenario.grades[s.id] + 1 } };
        const subjects = scenarioSubjects(student.subjects, sc);
        return { label: `${s.displayName} ${s.level} ${activeScenario.grades[s.id]} → ${activeScenario.grades[s.id] + 1}`, gain: countMeets(catalog.programs, subjects, scenarioTotals(student.subjects, sc)) - baseCount };
      });
    if ((activeScenario.corePoints ?? 0) < 3) {
      const sc = { ...activeScenario, corePoints: (activeScenario.corePoints ?? 0) + 1 };
      options.push({ label: `TOK+EE ${activeScenario.corePoints ?? 0} → ${sc.corePoints}`, gain: countMeets(catalog.programs, base, scenarioTotals(student.subjects, sc)) - baseCount });
    }
    return options.sort((a, b) => b.gain - a.gain);
  }, [catalog, student, activeScenario]);

  if (!catalog || !student) return null;
  const totals = scenarioTotals(student.subjects, activeScenario);
  const now = new Date();
  const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const ungraded = student.assessments
    .filter((a) => a.dueDate && a.grade === null)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  // Budoucí (vč. dneška) nahoře, proběhlé bez známky dole pod čarou.
  const upcoming = ungraded.filter((a) => a.dueDate >= todayIso).slice(0, 5);
  const awaitingGrade = ungraded.filter((a) => a.dueDate < todayIso);
  const subjectName = (id) => student.subjects.find((s) => s.id === id)?.displayName;
  const tracked = catalog.programs.filter((p) => !['research', 'considering', 'dropped'].includes(p.status));
  const uni = (id) => catalog.universities.find((u) => u.id === id)?.name;

  return (
    <div className="space-y-6">
      <PageHeader title={`Ahoj, ${user?.name ?? ''}`} subtitle="Rychlý přehled – kliknutím na kartu přejdete do příslušné sekce." />

      <div className="grid gap-4 md:grid-cols-3">
        <Link to="/predikce" className="card block border-l-4 border-l-violet-500 hover:shadow-md">
          <CardTitle section={PREDICTION}>Aktivní scénář „{activeScenario?.name}“</CardTitle>
          <div className="mt-1 text-4xl font-semibold tabular-nums">{scoreText(totals)}<span className="text-lg text-slate-400"> / 45</span></div>
          <div className="text-sm text-slate-600" title="Univerzity počítají celkové skóre včetně TOK+EE (až +3 b.)">
            předměty {totals.subjectsTotal} / 42 + TOK+EE {totals.coreKnown ? `${totals.corePoints} / 3` : 'nezadáno'}
          </div>
          <div className="text-sm text-slate-600">HL {totals.hlProfile.join('-')} · SL součet {totals.slSum}</div>
          {!totals.coreKnown && (
            <div className="mt-1 rounded bg-amber-50 px-2 py-1 text-xs text-amber-800">
              ⚠️ Rozpětí, protože TOK+EE zatím není zadáno (0–3 b.). Univerzity počítají celkové skóre včetně nich. Zadejte v Predikci.
            </div>
          )}
          {totals.diplomaIssues.length > 0 && <div className="mt-1 text-sm text-red-600">Diplom: {totals.diplomaIssues.join(', ')}</div>}
        </Link>

        <Link to="/katalog" className="card block border-l-4 border-l-sky-500 hover:shadow-md md:col-span-2">
          <CardTitle section={CATALOG}>Dosažitelnost podle oboru</CardTitle>
          <table className="w-full text-sm">
            <tbody>
              {catalog.fields.map((f) => {
                const ps = catalog.programs.filter((p) => p.fieldId === f.id);
                const c = (st) => ps.filter((p) => evaluation.get(p.id)?.status === st).length;
                return (
                  <tr key={f.id}>
                    <td className="py-1"><FieldChip name={f.name} /></td>
                    {['meets', 'borderline', 'fails', 'unknown'].map((st) => (
                      <td key={st} className="w-14 text-right tabular-nums" title={STATUS_META[st].label}>{STATUS_META[st].icon} {c(st)}</td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Link>
      </div>

      <ListsCard catalog={catalog} />

      <AveragesCard student={student} activeScenario={activeScenario} />

      <div className="grid gap-4 md:grid-cols-2">
        <div className="card border-l-4 border-l-violet-500">
          <CardTitle section={PREDICTION}>Kde se vyplatí přidat</CardTitle>
          <p className="mb-2 text-xs text-slate-500">O kolik programů víc by Lukas splňoval, kdyby se zlepšil o jednu známku.</p>
          <ul className="space-y-1 text-sm">
            {whatIf.map((w) => (
              <li key={w.label} className="flex items-center gap-2">
                <span className="w-48 shrink-0">{w.label}</span>
                <span className="h-2 rounded bg-violet-500" style={{ width: `${Math.max(2, w.gain * 4)}px` }} />
                <span className="tabular-nums text-slate-600">+{w.gain}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="card space-y-4 border-l-4 border-l-emerald-500">
          <div>
            <CardTitle section={SUBJECTS}>Nadcházející termíny</CardTitle>
            {upcoming.length ? (
              <ul className="space-y-1 text-sm">
                {upcoming.map((a) => (
                  <li key={a.id} className="flex gap-3">
                    <span className="w-24 shrink-0 tabular-nums text-slate-600">{formatDate(a.dueDate)}</span>
                    <span className="text-slate-500">{subjectName(a.subjectId)}</span>
                    <span>{a.name}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-500">
                {awaitingGrade.length
                  ? 'Žádné budoucí termíny.'
                  : <>Žádné termíny – doplňte je u assessmentů v <Link className="text-emerald-700 hover:underline" to="/predmety">Předmětech</Link>.</>}
              </p>
            )}
            {awaitingGrade.length > 0 && (
              <div className="mt-3 border-t border-slate-200 pt-2">
                <div className="mb-1 text-xs font-medium uppercase tracking-wide text-amber-700">Čeká na známku</div>
                <ul className="space-y-1 text-sm">
                  {awaitingGrade.map((a) => (
                    <li key={a.id} className="flex gap-3">
                      <span className="w-24 shrink-0 tabular-nums text-slate-400">{formatDate(a.dueDate)}</span>
                      <span className="text-slate-400">{subjectName(a.subjectId)}</span>
                      <span className="text-slate-600">{a.name}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          {tracked.length > 0 && (
            <div>
              <CardTitle section={CATALOG}>Přihlášky</CardTitle>
              <ul className="space-y-1 text-sm">
                {tracked.map((p) => (
                  <li key={p.id} className="flex justify-between gap-2">
                    <span>{uni(p.universityId)} – {p.name}</span>
                    <span className="whitespace-nowrap text-slate-500">{PROGRAM_STATUSES[p.status]}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
