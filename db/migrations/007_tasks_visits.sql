-- Checklist k přihlášce (úkoly u programu) a poznámky k návštěvám univerzit (UK a Irsko).
CREATE TABLE IF NOT EXISTS application_tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  program_id INTEGER NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  done INTEGER NOT NULL DEFAULT 0,
  due_date TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_tasks_program ON application_tasks(program_id);

CREATE TABLE IF NOT EXISTS visits (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  university_id INTEGER NOT NULL REFERENCES universities(id) ON DELETE CASCADE,
  visit_date TEXT,                 -- i budoucí datum = plánovaná návštěva
  kind TEXT NOT NULL DEFAULT 'open_day' CHECK(kind IN ('open_day', 'online', 'visit', 'other')),
  rating INTEGER CHECK(rating BETWEEN 1 AND 5),
  pros TEXT,
  cons TEXT,
  notes TEXT,
  follow_up TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_visits_university ON visits(university_id);
