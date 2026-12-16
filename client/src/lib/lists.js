import { useCallback, useMemo } from 'react';
import toast from 'react-hot-toast';
import { APPLICATION_GROUPS, groupForCountry, limitMessage, shortlistUsage } from '@calc';
import { useData } from '../context/DataContext';

/** Longlist / shortlist: počítadla podle limitů a bezpečné změny seznamu (hlídá limit UK 5, Irsko 10). */
export function useLists() {
  const { catalog, updateProgramField } = useData();

  const usage = useMemo(() => shortlistUsage(catalog.programs, catalog.universities), [catalog]);
  const unis = useMemo(() => new Map(catalog.universities.map((u) => [u.id, u])), [catalog]);

  const groupOf = useCallback((program) => groupForCountry(unis.get(program.universityId)?.country), [unis]);

  /** Vrátí hlášku, proč program nejde přidat do shortlistu, jinak null. */
  const shortlistBlocker = useCallback((program) => {
    if (program.listStage === 'shortlist') return null;
    const g = groupOf(program);
    return g ? limitMessage(g, usage[g].count) : null;
  }, [groupOf, usage]);

  const setStage = useCallback((program, stage) => {
    const next = stage || null;
    if (next === 'shortlist') {
      const blocker = shortlistBlocker(program);
      if (blocker) { toast.error(blocker); return; }
    }
    updateProgramField(program.id, { listStage: next });
  }, [shortlistBlocker, updateProgramField]);

  const setChoice = useCallback((program, choice) => updateProgramField(program.id, { ucasChoice: choice || null }), [updateProgramField]);

  return { usage, groups: APPLICATION_GROUPS, groupOf, shortlistBlocker, setStage, setChoice };
}
