CREATE TABLE IF NOT EXISTS workout_logs (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  log_date TEXT NOT NULL,
  workout_id TEXT,
  workout_name TEXT NOT NULL
);
