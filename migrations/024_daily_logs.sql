CREATE TABLE IF NOT EXISTS daily_logs (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  log_date TEXT NOT NULL,
  steps INTEGER,
  sleep_hours REAL,
  water_ml INTEGER,
  weight_kg REAL,
  adherence INTEGER,
  cardio_min INTEGER,
  soreness INTEGER,
  energy INTEGER,
  UNIQUE (client_id, log_date)
);
