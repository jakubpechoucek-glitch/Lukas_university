const { getDb } = require('../../db/db');
const repo = require('../repositories/catalog.repository');
const v = require('../utils/validate');
const { SUBJECT_CODES, SUBJECT_GROUPS } = require('../../shared/calc/subjects.mjs');
const { DEFAULT_TASKS } = require('../../shared/calc/deadlines.mjs');
const { APPLICATION_GROUPS, LIST_STAGES, UCAS_CHOICES, groupForCountry, limitMessage } = require('../../shared/calc/applications.mjs');

const STATUSES = ['research', 'considering', 'applying', 'applied', 'offer_conditional',
  'offer_unconditional', 'rejected', 'accepted', 'dropped'];
const KNOWN_SUBJECTS = new Set([...Object.keys(SUBJECT_CODES), ...Object.keys(SUBJECT_GROUPS)]);

function rankSort(text) {
  const m = text ? String(text).match(/\d+/) : null;
  return m ? Number(m[0]) : null;
}

// Pouze pole, která přišla v požadavku – PUT tak funguje i jako částečná úprava.
function pick(body, normalizers) {
  const out = {};
  for (const [key, fn] of Object.entries(normalizers)) {
    if (Object.prototype.hasOwnProperty.call(body, key)) out[key] = fn(body[key], key);
  }
  return out;
}

const UNIVERSITY_FIELDS = {
  name: (x) => v.requiredText(x, 'Název univerzity'),
  country: (x) => v.optionalText(x)?.toUpperCase().slice(0, 2) ?? null,
  city: v.optionalText, address: v.optionalText, website: v.optionalText, mapUrl: v.optionalText,
  worldRankText: v.optionalText, czConnection: v.optionalText, accommodation: v.optionalText,
  livingCosts: (x) => v.optionalInt(x, 'Životní náklady', { min: 0 }),
  livingCostsCurrency: v.optionalText, notes: v.optionalText,
};

function normalizeUniversity(body, { partial }) {
  if (!partial && body.name === undefined) v.fail('Název univerzity: povinné pole');
  const data = pick(body, UNIVERSITY_FIELDS);
  if ('worldRankText' in data) data.worldRankSort = rankSort(data.worldRankText);
  return data;
}

const PROGRAM_FIELDS = {
  universityId: (x) => v.optionalInt(x, 'Univerzita', { min: 1 }),
  fieldId: (x) => v.optionalInt(x, 'Obor', { min: 1 }),
  name: (x) => v.requiredText(x, 'Název programu'),
  degree: v.optionalText,
  durationYears: (x) => v.optionalNumber(x, 'Délka studia', { min: 0, max: 10 }),
  programUrl: v.optionalText,
  fieldRank: (x) => v.optionalInt(x, 'Oborový žebříček', { min: 1 }),
  subjectWorldRankText: v.optionalText, mastersInfo: v.optionalText,
  tuitionFee: (x) => v.optionalInt(x, 'Školné', { min: 0 }),
  tuitionCurrency: v.optionalText,
  applicationSystem: (x) => v.oneOf(x, 'Přihláškový systém', ['UCAS', 'Studielink', 'CAO', 'direct', 'other']),
  applicationDeadline: v.optionalText, openDays: v.optionalText, startDate: v.optionalText,
  requirementsText: v.optionalText,
  manualReview: (x) => (x ? 1 : 0),
  categoryOverride: (x) => v.oneOf(x, 'Kategorie', ['Reach', 'Target', 'Likely']),
  status: (x) => v.oneOf(x, 'Stav', STATUSES, 'research'),
  priority: (x) => v.optionalInt(x, 'Priorita', { min: 0 }),
  notes: v.optionalText,
  listStage: (x) => v.oneOf(x, 'Seznam', LIST_STAGES),
  ucasChoice: (x) => v.oneOf(x, 'Volba UCAS', UCAS_CHOICES),
};

function normalizeRequirementSets(sets) {
  if (!Array.isArray(sets)) v.fail('requirementSets: očekáváno pole');
  return sets.map((s, i) => {
    const label = `Sada ${i + 1}`;
    const hlProfile = Array.isArray(s.hlProfile) && s.hlProfile.length
      ? s.hlProfile.map((g) => v.grade(g, `${label}: HL profil`)).filter((g) => g !== null)
      : null;
    return {
      label: v.optionalText(s.label),
      kind: v.oneOf(s.kind, `${label}: druh`, ['typical', 'contextual'], 'typical'),
      minTotal: v.optionalInt(s.minTotal, `${label}: celkové skóre`, { min: 0, max: 45 }),
      totalBasis: v.oneOf(s.totalBasis, `${label}: základ skóre`, ['with_core', 'subjects_only'], 'with_core'),
      hlProfile: hlProfile?.length ? hlProfile : null,
      minHlSum: v.optionalInt(s.minHlSum, `${label}: součet HL`, { min: 0, max: 21 }),
      minEachSubject: v.optionalInt(s.minEachSubject, `${label}: minimum předmětu`, { min: 1, max: 7 }),
      requiresFullDiploma: s.requiresFullDiploma !== false,
      subjectRules: (s.subjectRules ?? []).map((r, j) => {
        const subjects = Array.isArray(r.subjects) ? r.subjects.filter(Boolean) : [];
        if (!subjects.length) v.fail(`${label}, pravidlo ${j + 1}: vyberte aspoň jeden předmět`);
        const unknown = subjects.filter((c) => !KNOWN_SUBJECTS.has(c));
        if (unknown.length) v.fail(`${label}, pravidlo ${j + 1}: neznámý předmět ${unknown.join(', ')}`);
        return {
          subjects,
          level: v.oneOf(r.level, `${label}: úroveň`, ['HL', 'SL', 'ANY'], 'ANY'),
          minGrade: v.grade(r.minGrade, `${label}, pravidlo ${j + 1}: minimální známka`) ?? v.fail(`${label}, pravidlo ${j + 1}: chybí minimální známka`),
          count: v.optionalInt(r.count, `${label}: počet`, { min: 1, max: 6 }) ?? 1,
          note: v.optionalText(r.note),
        };
      }),
    };
  });
}

function getCatalog() {
  return repo.getCatalog();
}

function createUniversity(body) {
  const id = repo.createUniversity(normalizeUniversity(body, { partial: false }));
  return repo.findUniversity(id);
}

function updateUniversity(id, body) {
  if (!repo.findUniversity(id)) throw { status: 404, message: 'Univerzita neexistuje' };
  repo.updateUniversity(id, normalizeUniversity(body, { partial: true }));
  return repo.findUniversity(id);
}

function deleteUniversity(id) {
  const n = repo.countPrograms(id);
  if (n) throw { status: 409, message: `Univerzita má ${n} program(ů) – nejdřív je smažte` };
  if (!repo.deleteUniversity(id)) throw { status: 404, message: 'Univerzita neexistuje' };
}

/**
 * Pravidla seznamů: limit shortlistu (UK 5, Irsko 10) a firm/insurance jen u UCAS programů v shortlistu.
 * Upravuje `data` (např. zruší volbu firm/insurance, když program z shortlistu odejde).
 */
function applyListRules(data, current) {
  const has = (k) => Object.prototype.hasOwnProperty.call(data, k);
  const universityId = has('universityId') ? data.universityId : current?.universityId;
  const stage = has('listStage') ? data.listStage : current?.listStage ?? null;
  const choice = has('ucasChoice') ? data.ucasChoice : current?.ucasChoice ?? null;
  const group = groupForCountry(repo.findUniversity(universityId)?.country);

  if (stage === 'shortlist' && group) {
    const message = limitMessage(group, repo.countShortlist(APPLICATION_GROUPS[group].countries, current?.id ?? 0));
    if (message) throw { status: 409, message };
  }
  if (choice && (stage !== 'shortlist' || group !== 'UCAS')) {
    if (has('ucasChoice') && data.ucasChoice) v.fail('Firm/insurance lze zvolit jen u programu v shortlistu z UK (UCAS)');
    data.ucasChoice = null; // program odešel ze shortlistu nebo z UK
  }
}

function addDefaultTasks(programId) {
  const program = repo.findProgram(programId);
  if (!program) throw { status: 404, message: 'Program neexistuje' };
  const group = groupForCountry(repo.findUniversity(program.universityId)?.country) ?? 'OTHER';
  const have = new Set(repo.listTasks(programId).map((t) => t.label));
  for (const label of DEFAULT_TASKS[group]) if (!have.has(label)) repo.addTask(programId, label);
  return repo.findProgram(programId);
}

// --- checklist k přihlášce ---
const TASK_FIELDS = {
  label: (x) => v.requiredText(x, 'Úkol'),
  done: (x) => (x ? 1 : 0),
  dueDate: (x) => {
    const d = v.optionalText(x);
    if (d && !/^\d{4}-\d{2}-\d{2}$/.test(d)) v.fail('Termín: očekáváno datum RRRR-MM-DD');
    return d;
  },
};

function createTask(programId, body) {
  if (!repo.findProgram(programId)) throw { status: 404, message: 'Program neexistuje' };
  const label = v.requiredText(body.label, 'Úkol');
  return repo.findTask(repo.addTask(programId, label, TASK_FIELDS.dueDate(body.dueDate)));
}

function updateTask(id, body) {
  if (!repo.findTask(id)) throw { status: 404, message: 'Úkol neexistuje' };
  repo.updateTask(id, pick(body, TASK_FIELDS));
  return repo.findTask(id);
}

function deleteTask(id) {
  if (!repo.deleteTask(id)) throw { status: 404, message: 'Úkol neexistuje' };
}

// --- návštěvy (jen UK a Irsko) ---
const VISIT_KINDS = ['open_day', 'online', 'visit', 'other'];
const VISIT_COUNTRIES = ['GB', 'IE'];
const VISIT_FIELDS = {
  universityId: (x) => v.optionalInt(x, 'Univerzita', { min: 1 }),
  visitDate: (x) => {
    const d = v.optionalText(x);
    if (d && !/^\d{4}-\d{2}-\d{2}$/.test(d)) v.fail('Datum: očekáváno RRRR-MM-DD');
    return d;
  },
  kind: (x) => v.oneOf(x, 'Druh návštěvy', VISIT_KINDS, 'open_day'),
  rating: (x) => v.optionalInt(x, 'Hodnocení', { min: 1, max: 5 }),
  pros: v.optionalText, cons: v.optionalText, notes: v.optionalText, followUp: v.optionalText,
};

function checkVisitUniversity(universityId) {
  const uni = repo.findUniversity(universityId);
  if (!uni) v.fail('Univerzita neexistuje');
  if (!VISIT_COUNTRIES.includes(uni.country)) v.fail('Poznámky k návštěvám jsou jen pro univerzity v UK a Irsku');
}

function createVisit(body) {
  const data = pick(body, VISIT_FIELDS);
  if (!data.universityId) v.fail('Univerzita: povinné pole');
  checkVisitUniversity(data.universityId);
  return repo.findVisit(repo.createVisit(data));
}

function updateVisit(id, body) {
  if (!repo.findVisit(id)) throw { status: 404, message: 'Návštěva neexistuje' };
  const data = pick(body, VISIT_FIELDS);
  if ('universityId' in data) checkVisitUniversity(data.universityId);
  repo.updateVisit(id, data);
  return repo.findVisit(id);
}

function deleteVisit(id) {
  if (!repo.deleteVisit(id)) throw { status: 404, message: 'Návštěva neexistuje' };
}

// --- open days (jen UK a Irsko) ---
const OPEN_DAY_FIELDS = {
  universityId: (x) => v.optionalInt(x, 'Univerzita', { min: 1 }),
  startDate: (x) => {
    const d = v.optionalText(x);
    if (d && !/^\d{4}-\d{2}-\d{2}$/.test(d)) v.fail('Datum: očekáváno RRRR-MM-DD');
    return d;
  },
  periodText: v.optionalText,
  kind: (x) => v.oneOf(x, 'Druh', ['on_campus', 'online'], 'on_campus'),
  status: (x) => v.oneOf(x, 'Stav termínu', ['confirmed', 'expected'], 'expected'),
  label: v.optionalText, url: v.optionalText, note: v.optionalText,
  planned: (x) => (x ? 1 : 0),
};

function checkOpenDay(data, current) {
  const universityId = 'universityId' in data ? data.universityId : current?.universityId;
  if (!universityId) v.fail('Univerzita: povinné pole');
  checkVisitUniversity(universityId);
  const startDate = 'startDate' in data ? data.startDate : current?.startDate;
  const period = 'periodText' in data ? data.periodText : current?.periodText;
  if (!startDate && !period) v.fail('Zadejte datum, nebo aspoň očekávané období');
  // Datum zadané ručně znamená potvrzený termín, pokud stav nebyl výslovně uveden.
  if (data.startDate && !('status' in data)) data.status = 'confirmed';
}

function createOpenDay(body) {
  const data = pick(body, OPEN_DAY_FIELDS);
  checkOpenDay(data, null);
  return repo.findOpenDay(repo.createOpenDay(data));
}

function updateOpenDay(id, body) {
  const current = repo.findOpenDay(id);
  if (!current) throw { status: 404, message: 'Termín neexistuje' };
  const data = pick(body, OPEN_DAY_FIELDS);
  checkOpenDay(data, current);
  repo.updateOpenDay(id, data);
  return repo.findOpenDay(id);
}

function deleteOpenDay(id) {
  if (!repo.deleteOpenDay(id)) throw { status: 404, message: 'Termín neexistuje' };
}

function saveProgram(id, body) {
  const db = getDb();
  return db.transaction(() => {
    const data = pick(body, PROGRAM_FIELDS);
    let programId = id;
    const current = id ? repo.findProgram(id) : null;
    if (id) {
      if (!current) throw { status: 404, message: 'Program neexistuje' };
      applyListRules(data, current);
      repo.updateProgram(id, data);
    } else {
      if (!data.universityId) v.fail('Univerzita: povinné pole');
      if (!data.fieldId) v.fail('Obor: povinné pole');
      if (!data.name) v.fail('Název programu: povinné pole');
      applyListRules(data, null);
      programId = repo.createProgram(data);
    }
    if (data.ucasChoice) repo.clearUcasChoice(data.ucasChoice, programId);
    if (data.listStage === 'shortlist' && !repo.listTasks(programId).length) addDefaultTasks(programId);
    if (body.requirementSets !== undefined) {
      repo.replaceRequirementSets(programId, normalizeRequirementSets(body.requirementSets));
    }
    return repo.findProgram(programId);
  })();
}

function deleteProgram(id) {
  if (!repo.deleteProgram(id)) throw { status: 404, message: 'Program neexistuje' };
}

module.exports = {
  getCatalog, createUniversity, updateUniversity, deleteUniversity,
  createProgram: (body) => saveProgram(null, body),
  updateProgram: (id, body) => saveProgram(id, body),
  deleteProgram, STATUSES, addDefaultTasks, createTask, updateTask, deleteTask, createVisit, updateVisit, deleteVisit,
  createOpenDay, updateOpenDay, deleteOpenDay,
};
