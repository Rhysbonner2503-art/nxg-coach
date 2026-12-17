CREATE TABLE IF NOT EXISTS checkin_questions (
  id TEXT PRIMARY KEY,
  template_id TEXT NOT NULL REFERENCES checkin_templates(id) ON DELETE CASCADE,
  section TEXT NOT NULL,
  sort INTEGER NOT NULL,
  question_key TEXT NOT NULL,
  label TEXT NOT NULL,
  help TEXT,
  type TEXT NOT NULL,
  required INTEGER NOT NULL,
  config TEXT
);
