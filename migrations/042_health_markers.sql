CREATE TABLE IF NOT EXISTS health_markers (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('blood_pressure', 'bloodwork')),
  taken_on TEXT NOT NULL,
  label TEXT NOT NULL,
  value TEXT NOT NULL,
  note TEXT
);
