const { test, after, before } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lukas-crud-'));
process.env.DATABASE_URL = path.join(tmpDir, 'test.db');
process.env.JWT_SECRET = 'test-secret';
process.env.BCRYPT_ROUNDS = '4';
process.env.BOOTSTRAP_USERS = 'Student|student@example.com|student';
process.env.INITIAL_PASSWORD = 'Docasne1';

const request = require('supertest');
const app = require('../server/index');
const { closeDb } = require('../db/db');

let token;
const api = (method, url) => request(app)[method](url).set('Authorization', `Bearer ${token}`);

before(async () => {
  const res = await request(app).post('/api/auth/login').send({ email: 'student@example.com', password: 'Docasne1' });
  token = res.body.data.token;
});

after(() => {
  closeDb();
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('katalog: načtení s požadavky', async () => {
  const res = await api('get', '/api/catalog');
  assert.equal(res.status, 200);
  const { fields, universities, programs } = res.body.data;
  assert.equal(fields.length, 4);
  assert.equal(universities.length, 36);
  assert.equal(programs.length, 67);
  const bath = programs.find((p) => p.name === 'Health and Exercise Science BSc');
  assert.equal(bath.requirementSets.length, 2);
  assert.deepEqual(bath.requirementSets[1].hlProfile, [7, 6, 5]);
  assert.equal(bath.requirementSets[0].subjectRules[0].minGrade, 6);
});

test('katalog: přidání univerzity a programu s požadavky, úprava, smazání', async () => {
  let res = await api('post', '/api/catalog/universities').send({ name: 'University of Warwick 2', country: 'gb', worldRankText: '69' });
  assert.equal(res.status, 201);
  assert.equal(res.body.data.country, 'GB');
  assert.equal(res.body.data.worldRankSort, 69);
  const uniId = res.body.data.id;

  res = await api('post', '/api/catalog/programs').send({
    universityId: uniId, fieldId: 2, name: 'Management BSc', tuitionFee: '30000', tuitionCurrency: 'GBP',
    requirementSets: [{ minTotal: 38, hlProfile: [6, 6, 6], subjectRules: [{ subjects: ['MATH'], level: 'ANY', minGrade: 6 }] }],
  });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  const program = res.body.data;
  assert.equal(program.tuitionFee, 30000);
  assert.equal(program.status, 'research');
  assert.equal(program.requirementSets[0].kind, 'typical');
  assert.equal(program.requirementSets[0].subjectRules[0].count, 1);

  res = await api('put', `/api/catalog/programs/${program.id}`).send({ status: 'applying', requirementSets: [] });
  assert.equal(res.body.data.status, 'applying');
  assert.equal(res.body.data.name, 'Management BSc', 'částečná úprava nemění ostatní pole');
  assert.equal(res.body.data.requirementSets.length, 0);

  res = await api('delete', `/api/catalog/universities/${uniId}`);
  assert.equal(res.status, 409, 'univerzitu s programy nelze smazat');
  assert.equal((await api('delete', `/api/catalog/programs/${program.id}`)).status, 204);
  assert.equal((await api('delete', `/api/catalog/universities/${uniId}`)).status, 204);
});

test('katalog: validace', async () => {
  let res = await api('post', '/api/catalog/programs').send({ universityId: 1, fieldId: 1, name: 'X', requirementSets: [{ hlProfile: [8] }] });
  assert.equal(res.status, 422);
  res = await api('post', '/api/catalog/programs').send({ universityId: 1, fieldId: 1, name: 'X', requirementSets: [{ subjectRules: [{ subjects: ['NOPE'], minGrade: 5 }] }] });
  assert.equal(res.status, 422);
  assert.match(res.body.error, /NOPE/);
  res = await api('post', '/api/catalog/programs').send({ universityId: 9999, fieldId: 1, name: 'X' });
  assert.equal(res.status, 422);
  res = await api('put', '/api/catalog/programs/99999').send({ name: 'X' });
  assert.equal(res.status, 404);
  res = await api('post', '/api/catalog/universities').send({ country: 'GB' });
  assert.equal(res.status, 422);
});

test('student: scénáře – úprava známek, kopie, aktivace, smazání', async () => {
  let res = await api('get', '/api/student');
  const { subjects, scenarios } = res.body.data;
  assert.equal(subjects.length, 6);
  assert.equal(scenarios.length, 6);
  assert.equal(scenarios.filter((s) => s.source === 'averages').length, 1);
  const active = scenarios.find((s) => s.isActive);
  assert.equal(active.name, 'moje predikce');

  const grades = Object.fromEntries(subjects.map((s) => [s.id, 6]));
  res = await api('put', `/api/scenarios/${active.id}`).send({ grades, corePoints: 2 });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.corePoints, 2);
  assert.equal(Object.values(res.body.data.grades).reduce((a, b) => a + b), 36);

  res = await api('put', `/api/scenarios/${active.id}`).send({ grades: { [subjects[0].id]: 8 } });
  assert.equal(res.status, 422);
  res = await api('put', `/api/scenarios/${active.id}`).send({ corePoints: 4 });
  assert.equal(res.status, 422);

  res = await api('post', '/api/scenarios').send({ name: 'kopie', copyFrom: active.id });
  assert.equal(res.status, 201);
  const copy = res.body.data;
  assert.equal(copy.corePoints, 2);
  assert.equal(Object.keys(copy.grades).length, 6);

  res = await api('post', `/api/scenarios/${copy.id}/activate`);
  assert.equal(res.body.data.filter((s) => s.isActive).length, 1);
  assert.equal(res.body.data.find((s) => s.isActive).id, copy.id);

  res = await api('delete', `/api/scenarios/${copy.id}`);
  assert.equal(res.status, 200);
  assert.equal(res.body.data.filter((s) => s.isActive).length, 1, 'po smazání aktivního se aktivuje jiný');
});

test('student: scénář podle průměrů – známky nejdou měnit, nejde smazat, jde aktivovat', async () => {
  const { subjects, scenarios } = (await api('get', '/api/student')).body.data;
  const avg = scenarios.find((s) => s.source === 'averages');
  assert.equal(avg.name, 'podle průměrů');

  let res = await api('put', `/api/scenarios/${avg.id}`).send({ grades: { [subjects[0].id]: 6 } });
  assert.equal(res.status, 422);
  res = await api('put', `/api/scenarios/${avg.id}`).send({ corePoints: 2, name: 'z průměrů' });
  assert.equal(res.status, 200, 'TOK+EE a název jdou měnit');
  assert.equal(res.body.data.corePoints, 2);

  assert.equal((await api('delete', `/api/scenarios/${avg.id}`)).status, 409);
  res = await api('post', `/api/scenarios/${avg.id}/activate`);
  assert.equal(res.body.data.find((s) => s.isActive).id, avg.id);
});

test('student: assessmenty a předměty', async () => {
  const { subjects } = (await api('get', '/api/student')).body.data;
  const bio = subjects.find((s) => s.code === 'BIO');

  let res = await api('post', '/api/assessments').send({ subjectId: bio.id, term: 'G11-S2', name: 'Unit 3 KU', weight: 0.25, criterion: 'KU', dueDate: '2027-02-10' });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  const a = res.body.data;
  assert.equal(a.grade, null);
  assert.equal(a.sortOrder, 0);

  res = await api('put', `/api/assessments/${a.id}`).send({ grade: 6 });
  assert.equal(res.body.data.grade, 6);
  assert.equal(res.body.data.name, 'Unit 3 KU');
  res = await api('put', `/api/assessments/${a.id}`).send({ grade: null });
  assert.equal(res.body.data.grade, null, 'známku lze smazat');

  assert.equal((await api('put', `/api/assessments/${a.id}`).send({ weight: 2 })).status, 422);
  assert.equal((await api('put', `/api/assessments/${a.id}`).send({ dueDate: '10.2.2027' })).status, 422);
  assert.equal((await api('post', '/api/assessments').send({ subjectId: bio.id, term: 'G13-S1', name: 'x', weight: 0.1 })).status, 422);

  assert.equal((await api('delete', `/api/assessments/${a.id}`)).status, 204);
  assert.equal((await api('delete', `/api/assessments/${a.id}`)).status, 404);

  res = await api('put', `/api/subjects/${bio.id}`).send({ displayName: 'Biology HL' });
  assert.equal(res.body.data.displayName, 'Biology HL');
  assert.equal(res.body.data.ismMean2025, 4.71, 'neposlaná pole zůstávají');
});

// --- longlist / shortlist, limity a zúžení UCAS ---------------------------------------------------

async function programsOf(country) {
  const { universities, programs } = (await api('get', '/api/catalog')).body.data;
  const ids = new Set(universities.filter((u) => u.country === country).map((u) => u.id));
  return programs.filter((p) => ids.has(p.universityId));
}

test('seznamy: UK shortlist je omezen na 5, Irsko na 10', async () => {
  const uk = await programsOf('GB');
  assert.ok(uk.length > 6);
  for (const p of uk.slice(0, 5)) {
    const res = await api('put', `/api/catalog/programs/${p.id}`).send({ listStage: 'shortlist' });
    assert.equal(res.status, 200, JSON.stringify(res.body));
  }
  let res = await api('put', `/api/catalog/programs/${uk[5].id}`).send({ listStage: 'shortlist' });
  assert.equal(res.status, 409);
  assert.match(res.body.error, /nejvýš 5/);
  res = await api('put', `/api/catalog/programs/${uk[5].id}`).send({ listStage: 'longlist' });
  assert.equal(res.status, 200, 'longlist limit nemá');
  // Úprava programu, který už v shortlistu je, limit nespouští.
  res = await api('put', `/api/catalog/programs/${uk[0].id}`).send({ notes: 'x' });
  assert.equal(res.status, 200);

  const ie = await programsOf('IE');
  assert.equal(ie.length, 10);
  for (const p of ie) {
    assert.equal((await api('put', `/api/catalog/programs/${p.id}`).send({ listStage: 'shortlist' })).status, 200);
  }
  res = await api('post', '/api/catalog/programs').send({
    universityId: ie[0].universityId, fieldId: 1, name: 'Jedenácté', listStage: 'shortlist',
  });
  assert.equal(res.status, 409, 'jedenáctý irský program se do shortlistu nevejde');
  assert.equal((await api('put', `/api/catalog/programs/${uk[0].id}`).send({ listStage: 'nonsense' })).status, 422);
});

test('seznamy: firm a insurance – jen v UCAS shortlistu, vždy nejvýš po jednom', async () => {
  const uk = (await programsOf('GB')).filter((p) => p.listStage === 'shortlist');
  const ie = (await programsOf('IE'))[0];
  const [a, b, c] = uk;

  let res = await api('put', `/api/catalog/programs/${a.id}`).send({ ucasChoice: 'firm' });
  assert.equal(res.body.data.ucasChoice, 'firm');
  res = await api('put', `/api/catalog/programs/${b.id}`).send({ ucasChoice: 'firm' });
  assert.equal(res.body.data.ucasChoice, 'firm');
  let all = (await api('get', '/api/catalog')).body.data.programs;
  assert.equal(all.find((p) => p.id === a.id).ucasChoice, null, 'nový firm vytlačí starý');

  await api('put', `/api/catalog/programs/${c.id}`).send({ ucasChoice: 'insurance' });
  all = (await api('get', '/api/catalog')).body.data.programs;
  assert.equal(all.filter((p) => p.ucasChoice === 'firm').length, 1);
  assert.equal(all.filter((p) => p.ucasChoice === 'insurance').length, 1);

  // Irsko nemá firm/insurance; program mimo shortlist také ne.
  assert.equal((await api('put', `/api/catalog/programs/${ie.id}`).send({ ucasChoice: 'firm' })).status, 422);
  const outside = all.find((p) => !p.listStage && uk.every((x) => x.id !== p.id) && p.universityId === a.universityId)
    ?? all.find((p) => p.listStage === 'longlist');
  assert.equal((await api('put', `/api/catalog/programs/${outside.id}`).send({ ucasChoice: 'insurance' })).status, 422);

  // Odchod ze shortlistu volbu zruší.
  res = await api('put', `/api/catalog/programs/${b.id}`).send({ listStage: 'longlist' });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.ucasChoice, null);
});

test('předměty: G12-S2 už není povolené pololetí', async () => {
  const { subjects } = (await api('get', '/api/student')).body.data;
  let res = await api('post', '/api/assessments').send({ subjectId: subjects[0].id, term: 'G12-S2', name: 'X', weight: 0.1 });
  assert.equal(res.status, 422);
  res = await api('post', '/api/assessments').send({ subjectId: subjects[0].id, term: 'G12-S1', name: 'X', weight: 0.1 });
  assert.equal(res.status, 201);
  await api('delete', `/api/assessments/${res.body.data.id}`);
});

test('checklist: výchozí úkoly při vstupu do shortlistu, přidání, odškrtnutí, smazání', async () => {
  const ie = (await programsOf('IE'))[0];
  let { body } = await api('get', '/api/catalog');
  let prog = body.data.programs.find((p) => p.id === ie.id);
  assert.ok(prog.tasks.length >= 5, 'Irsko je v shortlistu z předchozího testu, úkoly se založily');
  assert.ok(prog.tasks.some((t) => /CAO/.test(t.label)));

  let res = await api('post', `/api/catalog/programs/${ie.id}/tasks`).send({ label: 'Poslat motivační dopis', dueDate: '2027-01-15' });
  assert.equal(res.status, 201);
  const task = res.body.data;
  res = await api('put', `/api/catalog/tasks/${task.id}`).send({ done: true });
  assert.equal(res.body.data.done, true);
  assert.equal(res.body.data.label, 'Poslat motivační dopis');
  assert.equal((await api('put', `/api/catalog/tasks/${task.id}`).send({ dueDate: 'zítra' })).status, 422);
  assert.equal((await api('post', `/api/catalog/programs/${ie.id}/tasks`).send({ label: ' ' })).status, 422);
  assert.equal((await api('delete', `/api/catalog/tasks/${task.id}`)).status, 204);

  const before = prog.tasks.length;
  res = await api('post', `/api/catalog/programs/${ie.id}/tasks/defaults`);
  assert.equal(res.body.data.tasks.length, before, 'doplnění výchozích nevytváří duplicity');
});

test('návštěvy: jen UK a Irsko', async () => {
  const { universities } = (await api('get', '/api/catalog')).body.data;
  const gb = universities.find((u) => u.country === 'GB');
  const nl = universities.find((u) => u.country === 'NL');

  let res = await api('post', '/api/catalog/visits').send({ universityId: gb.id, visitDate: '2026-11-20', kind: 'open_day', rating: 4, pros: 'campus', notes: 'moc hezké' });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  const visit = res.body.data;
  assert.equal(visit.rating, 4);
  assert.equal((await api('post', '/api/catalog/visits').send({ universityId: nl.id })).status, 422);
  assert.equal((await api('put', `/api/catalog/visits/${visit.id}`).send({ rating: 9 })).status, 422);
  res = await api('put', `/api/catalog/visits/${visit.id}`).send({ cons: 'drahé ubytování' });
  assert.equal(res.body.data.cons, 'drahé ubytování');
  assert.equal(res.body.data.pros, 'campus');
  assert.equal((await api('get', '/api/catalog')).body.data.visits.length, 1);
  assert.equal((await api('delete', `/api/catalog/visits/${visit.id}`)).status, 204);
});

test('open days: seed z rešerše, přidání vlastního termínu, plánování, jen UK a Irsko', async () => {
  const { universities, openDays } = (await api('get', '/api/catalog')).body.data;
  assert.ok(openDays.length > 30, 'seed nahrál termíny');
  const exeter = universities.find((u) => u.name === 'University of Exeter');
  const confirmed = openDays.filter((d) => d.status === 'confirmed' && d.startDate);
  assert.ok(confirmed.some((d) => d.universityId === exeter.id && d.startDate === '2027-06-04'));
  assert.ok(openDays.some((d) => d.status === 'expected' && !d.startDate && d.periodText), 'očekávané termíny bez data');

  const nl = universities.find((u) => u.country === 'NL');
  assert.equal((await api('post', '/api/catalog/open-days').send({ universityId: nl.id, startDate: '2027-06-01' })).status, 422);
  assert.equal((await api('post', '/api/catalog/open-days').send({ universityId: exeter.id })).status, 422, 'chybí datum i období');
  assert.equal((await api('post', '/api/catalog/open-days').send({ universityId: exeter.id, startDate: 'brzy' })).status, 422);

  let res = await api('post', '/api/catalog/open-days').send({ universityId: exeter.id, startDate: '2027-07-10', label: 'Vlastní' });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  assert.equal(res.body.data.status, 'confirmed', 'ručně zadané datum = potvrzený termín');
  const id = res.body.data.id;
  res = await api('put', `/api/catalog/open-days/${id}`).send({ planned: true });
  assert.equal(res.body.data.planned, true);
  assert.equal(res.body.data.startDate, '2027-07-10');

  // Očekávaný termín lze potvrdit zadáním data.
  const expected = openDays.find((d) => d.status === 'expected' && !d.startDate);
  res = await api('put', `/api/catalog/open-days/${expected.id}`).send({ startDate: '2027-06-18' });
  assert.equal(res.body.data.status, 'confirmed');
  assert.equal((await api('delete', `/api/catalog/open-days/${id}`)).status, 204);
  assert.equal((await api('delete', `/api/catalog/open-days/${id}`)).status, 404);
});
