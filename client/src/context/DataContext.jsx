import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import api from '../services/api';
import { ibTotals, evaluateProgramWithCore } from '@calc';
import { averageGrades } from '../lib/averages';

const DataContext = createContext(null);

const apiError = (err) => err.response?.data?.error || 'Uložení se nezdařilo';

/** Předměty scénáře ve tvaru, který očekávají výpočty v shared/calc. */
export function scenarioSubjects(subjects, scenario) {
  return subjects.map((s) => ({ code: s.code, level: s.level, grade: scenario?.grades?.[s.id] ?? null }));
}

// corePoints záměrně bez `?? 0`: nezadané TOK+EE (null) znamená rozpětí 0–3 b., ne nulu.
export function scenarioTotals(subjects, scenario) {
  return ibTotals(scenarioSubjects(subjects, scenario), scenario?.corePoints, {
    tok: scenario?.tokGrade, ee: scenario?.eeGrade,
  });
}

/** Vyhodnocení programu pro scénář s ohledem na TOK+EE (rozpětí, když není zadáno). */
export function evaluateForScenario(program, subjects, scenario) {
  return evaluateProgramWithCore(program, scenarioSubjects(subjects, scenario), scenario?.corePoints, {
    tok: scenario?.tokGrade, ee: scenario?.eeGrade,
  });
}

export function DataProvider({ children }) {
  const [catalog, setCatalog] = useState(null);
  const [student, setStudent] = useState(null);
  const [error, setError] = useState(null);

  const reload = useCallback(async () => {
    try {
      const [c, s] = await Promise.all([api.get('/catalog'), api.get('/student')]);
      setCatalog(c.data.data);
      setStudent(s.data.data);
      setError(null);
    } catch (err) {
      setError(apiError(err));
    }
  }, []);

  useEffect(() => { reload(); }, [reload]);

  // Obecný pomocník: zavolá API, při chybě ukáže hlášku a načte data znovu (vrátí optimistickou změnu).
  const call = useCallback(async (fn) => {
    try {
      return await fn();
    } catch (err) {
      toast.error(apiError(err));
      reload();
      throw err;
    }
  }, [reload]);

  const actions = useMemo(() => ({
    reload,

    // --- katalog ---
    async saveProgram(program) {
      const { data } = await call(() => (program.id
        ? api.put(`/catalog/programs/${program.id}`, program)
        : api.post('/catalog/programs', program)));
      setCatalog((c) => ({
        ...c,
        programs: program.id ? c.programs.map((p) => (p.id === program.id ? data.data : p)) : [...c.programs, data.data],
      }));
      return data.data;
    },
    async updateProgramField(id, patch) {
      // Stejná pravidla jako na serveru: firm/insurance jen v shortlistu a vždy nejvýš u jednoho programu.
      setCatalog((c) => ({
        ...c,
        programs: c.programs.map((p) => {
          if (p.id === id) {
            const next = { ...p, ...patch };
            return next.listStage === 'shortlist' ? next : { ...next, ucasChoice: null };
          }
          return patch.ucasChoice && p.ucasChoice === patch.ucasChoice ? { ...p, ucasChoice: null } : p;
        }),
      }));
      const { data } = await call(() => api.put(`/catalog/programs/${id}`, patch));
      // Server mohl založit výchozí checklist (vstup do shortlistu) – převezmeme jeho úkoly.
      if (patch.listStage === 'shortlist') {
        setCatalog((c) => ({ ...c, programs: c.programs.map((p) => (p.id === id ? { ...p, tasks: data.data.tasks } : p)) }));
      }
    },
    async deleteProgram(id) {
      await call(() => api.delete(`/catalog/programs/${id}`));
      setCatalog((c) => ({ ...c, programs: c.programs.filter((p) => p.id !== id) }));
    },
    async saveUniversity(uni) {
      const { data } = await call(() => (uni.id
        ? api.put(`/catalog/universities/${uni.id}`, uni)
        : api.post('/catalog/universities', uni)));
      setCatalog((c) => ({
        ...c,
        universities: (uni.id ? c.universities.map((u) => (u.id === uni.id ? data.data : u)) : [...c.universities, data.data])
          .sort((a, b) => a.name.localeCompare(b.name)),
      }));
      return data.data;
    },
    async deleteUniversity(id) {
      await call(() => api.delete(`/catalog/universities/${id}`));
      setCatalog((c) => ({ ...c, universities: c.universities.filter((u) => u.id !== id) }));
    },

    // --- checklist k přihlášce ---
    async createTask(programId, task) {
      const { data } = await call(() => api.post(`/catalog/programs/${programId}/tasks`, task));
      setCatalog((c) => ({ ...c, programs: c.programs.map((p) => (p.id === programId ? { ...p, tasks: [...p.tasks, data.data] } : p)) }));
    },
    async updateTask(programId, id, patch) {
      setCatalog((c) => ({
        ...c,
        programs: c.programs.map((p) => (p.id === programId ? { ...p, tasks: p.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) } : p)),
      }));
      await call(() => api.put(`/catalog/tasks/${id}`, patch));
    },
    async deleteTask(programId, id) {
      setCatalog((c) => ({ ...c, programs: c.programs.map((p) => (p.id === programId ? { ...p, tasks: p.tasks.filter((t) => t.id !== id) } : p)) }));
      await call(() => api.delete(`/catalog/tasks/${id}`));
    },
    async addDefaultTasks(programId) {
      const { data } = await call(() => api.post(`/catalog/programs/${programId}/tasks/defaults`));
      setCatalog((c) => ({ ...c, programs: c.programs.map((p) => (p.id === programId ? data.data : p)) }));
    },

    // --- návštěvy univerzit ---
    async saveVisit(visit) {
      const { data } = await call(() => (visit.id ? api.put(`/catalog/visits/${visit.id}`, visit) : api.post('/catalog/visits', visit)));
      setCatalog((c) => ({ ...c, visits: visit.id ? c.visits.map((x) => (x.id === visit.id ? data.data : x)) : [data.data, ...c.visits] }));
      return data.data;
    },
    async deleteVisit(id) {
      await call(() => api.delete(`/catalog/visits/${id}`));
      setCatalog((c) => ({ ...c, visits: c.visits.filter((x) => x.id !== id) }));
    },

    // --- open days ---
    async saveOpenDay(day) {
      const { data } = await call(() => (day.id ? api.put(`/catalog/open-days/${day.id}`, day) : api.post('/catalog/open-days', day)));
      setCatalog((c) => ({ ...c, openDays: day.id ? c.openDays.map((x) => (x.id === day.id ? data.data : x)) : [...c.openDays, data.data] }));
      return data.data;
    },
    async setOpenDayPlanned(id, planned) {
      setCatalog((c) => ({ ...c, openDays: c.openDays.map((x) => (x.id === id ? { ...x, planned } : x)) }));
      await call(() => api.put(`/catalog/open-days/${id}`, { planned }));
    },
    async deleteOpenDay(id) {
      await call(() => api.delete(`/catalog/open-days/${id}`));
      setCatalog((c) => ({ ...c, openDays: c.openDays.filter((x) => x.id !== id) }));
    },

    // --- scénáře ---
    async updateScenario(id, patch) {
      setStudent((s) => ({
        ...s,
        scenarios: s.scenarios.map((sc) => (sc.id === id
          ? { ...sc, ...patch, grades: patch.grades ? { ...sc.grades, ...patch.grades } : sc.grades }
          : sc)),
      }));
      await call(() => api.put(`/scenarios/${id}`, patch));
    },
    async createScenario(name, copyFrom) {
      const { data } = await call(() => api.post('/scenarios', { name, copyFrom }));
      setStudent((s) => ({ ...s, scenarios: [...s.scenarios, data.data] }));
      return data.data;
    },
    async activateScenario(id) {
      setStudent((s) => ({ ...s, scenarios: s.scenarios.map((sc) => ({ ...sc, isActive: sc.id === id })) }));
      await call(() => api.post(`/scenarios/${id}/activate`));
    },
    async deleteScenario(id) {
      const { data } = await call(() => api.delete(`/scenarios/${id}`));
      setStudent((s) => ({ ...s, scenarios: data.data }));
    },

    // --- předměty a assessmenty ---
    async updateSubject(id, patch) {
      setStudent((s) => ({ ...s, subjects: s.subjects.map((x) => (x.id === id ? { ...x, ...patch } : x)) }));
      await call(() => api.put(`/subjects/${id}`, patch));
    },
    async createAssessment(assessment) {
      const { data } = await call(() => api.post('/assessments', assessment));
      setStudent((s) => ({ ...s, assessments: [...s.assessments, data.data] }));
    },
    async updateAssessment(id, patch) {
      setStudent((s) => ({ ...s, assessments: s.assessments.map((a) => (a.id === id ? { ...a, ...patch } : a)) }));
      await call(() => api.put(`/assessments/${id}`, patch));
    },
    async deleteAssessment(id) {
      setStudent((s) => ({ ...s, assessments: s.assessments.filter((a) => a.id !== id) }));
      await call(() => api.delete(`/assessments/${id}`));
    },
  }), [call, reload]);

  // Scénář „podle průměrů“ nemá uložené známky – dopočítají se z assessmentů, takže se mění živě.
  const studentView = useMemo(() => {
    if (!student) return student;
    const derived = averageGrades(student.subjects, student.assessments);
    return {
      ...student,
      scenarios: student.scenarios.map((sc) => (sc.source === 'averages' ? { ...sc, grades: derived } : sc)),
    };
  }, [student]);

  const value = useMemo(() => {
    const activeScenario = studentView?.scenarios.find((s) => s.isActive) ?? studentView?.scenarios[0] ?? null;
    return { catalog, student: studentView, error, activeScenario, ...actions };
  }, [catalog, studentView, error, actions]);

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used inside DataProvider');
  return ctx;
}

/** Vyhodnocení všech programů pro daný scénář → Map(programId → výsledek). */
export function useEvaluation(scenario) {
  const { catalog, student } = useData();
  return useMemo(() => {
    if (!catalog || !student || !scenario) return new Map();
    return new Map(catalog.programs.map((p) => [p.id, evaluateForScenario(p, student.subjects, scenario)]));
  }, [catalog, student, scenario]);
}
