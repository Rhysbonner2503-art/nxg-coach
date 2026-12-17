CREATE TABLE IF NOT EXISTS checkin_templates (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  status TEXT NOT NULL,
  instructions TEXT
);
