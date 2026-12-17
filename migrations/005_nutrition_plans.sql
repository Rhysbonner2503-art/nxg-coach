CREATE TABLE IF NOT EXISTS nutrition_plans (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  client_id TEXT REFERENCES clients(id) ON DELETE CASCADE,
  is_template INTEGER NOT NULL,
  status TEXT NOT NULL,
  notes TEXT,
  tags TEXT NOT NULL DEFAULT ''
);
