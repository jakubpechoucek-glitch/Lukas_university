// Jednorázově nahraje open days z db/seed/open-days.json (výsledek rešerše, prosinec 2026).
// Značka v tabulce _migrations zajistí, že se to stane jen jednou – smazané nebo upravené řádky se nevrací.
const path = require('path');
const fs = require('fs');
const { getDb } = require('./db');

const MARKER = 'seed:open-days:1';
const FILE = path.join(__dirname, 'seed', 'open-days.json');

function seedOpenDays(db = getDb()) {
  if (db.prepare('SELECT 1 FROM _migrations WHERE filename = ?').get(MARKER)) return { skipped: true };
  const unis = Object.fromEntries(db.prepare('SELECT id, name FROM universities').all().map((u) => [u.name, u.id]));
  if (!Object.keys(unis).length) return { skipped: true }; // katalog ještě není nahraný – zkusí se při příštím startu

  const ins = db.prepare(`
    INSERT INTO open_days (university_id, start_date, period_text, kind, status, label, url, note)
    VALUES (@universityId, @startDate, @periodText, @kind, @status, @label, @url, @note)
  `);
  const { openDays } = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  let count = 0;
  db.transaction(() => {
    for (const d of openDays) {
      const universityId = unis[d.university];
      if (!universityId) continue;
      ins.run({ universityId, startDate: d.startDate ?? null, periodText: d.periodText ?? null, kind: d.kind, status: d.status,
        label: d.label ?? null, url: d.url ?? null, note: d.note ?? null });
      count++;
    }
    db.prepare('INSERT INTO _migrations (filename) VALUES (?)').run(MARKER);
  })();
  return { count };
}

module.exports = { seedOpenDays };
