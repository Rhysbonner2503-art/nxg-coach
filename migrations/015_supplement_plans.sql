CREATE TABLE IF NOT EXISTS supplement_plans (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  client_id TEXT REFERENCES clients(id) ON DELETE CASCADE,
  is_template INTEGER NOT NULL,
  notes TEXT
);
