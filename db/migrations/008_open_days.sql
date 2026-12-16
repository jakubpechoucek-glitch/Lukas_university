-- Termíny open days univerzit v UK a Irsku (plánování cesty).
-- start_date je NULL, dokud škola termín nezveřejní – pak je řádek „očekávaný“ s textovým obdobím.
CREATE TABLE IF NOT EXISTS open_days (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  university_id INTEGER NOT NULL REFERENCES universities(id) ON DELETE CASCADE,
  start_date TEXT,
  period_text TEXT,                -- „červen 2027“, „říjen 2027 (odhad)“
  kind TEXT NOT NULL DEFAULT 'on_campus' CHECK(kind IN ('on_campus', 'online')),
  status TEXT NOT NULL DEFAULT 'expected' CHECK(status IN ('confirmed', 'expected')),
  label TEXT,
  url TEXT,
  note TEXT,
  planned INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_open_days_university ON open_days(university_id);
CREATE INDEX IF NOT EXISTS idx_open_days_date ON open_days(start_date);
