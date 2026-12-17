ALTER TABLE clients ADD COLUMN IF NOT EXISTS adaptive_paused INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS supplement_logs (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  log_date TEXT NOT NULL,
  supplement_id TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS adaptive_nudge_log (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  log_date TEXT NOT NULL,
  pillar TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (client_id, log_date, pillar)
);
