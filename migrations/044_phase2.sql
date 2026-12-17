ALTER TABLE clients ADD COLUMN IF NOT EXISTS count_fluids INTEGER NOT NULL DEFAULT 1;
ALTER TABLE clients ADD COLUMN IF NOT EXISTS bottle_ml INTEGER;

CREATE TABLE IF NOT EXISTS drink_logs (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  log_date TEXT NOT NULL,
  kind TEXT NOT NULL,
  ml INTEGER NOT NULL,
  caffeine_mg INTEGER NOT NULL DEFAULT 0,
  electrolytes INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS wearable_connections (
  client_id TEXT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  provider TEXT NOT NULL,
  status TEXT NOT NULL,
  access_token TEXT,
  refresh_token TEXT,
  connected_at TEXT,
  PRIMARY KEY (client_id, provider)
);

CREATE TABLE IF NOT EXISTS wearable_days (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  provider TEXT NOT NULL,
  log_date TEXT NOT NULL,
  readiness INTEGER,
  sleep_score INTEGER,
  sleep_hours REAL,
  hrv_ms INTEGER,
  resting_hr INTEGER,
  steps INTEGER,
  temp_deviation REAL,
  UNIQUE (client_id, provider, log_date)
);

CREATE TABLE IF NOT EXISTS knowledge_articles (
  id TEXT PRIMARY KEY,
  guide TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  sort INTEGER NOT NULL,
  published INTEGER NOT NULL DEFAULT 1
);
