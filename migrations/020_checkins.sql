CREATE TABLE IF NOT EXISTS checkins (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  template_id TEXT NOT NULL REFERENCES checkin_templates(id),
  due_on TEXT NOT NULL,
  status TEXT NOT NULL,
  submitted_at TEXT,
  reviewed_at TEXT,
  feedback TEXT,
  weight_kg REAL,
  steps INTEGER,
  sleep_hours REAL,
  energy INTEGER,
  soreness INTEGER
);
