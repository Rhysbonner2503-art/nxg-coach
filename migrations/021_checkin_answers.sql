CREATE TABLE IF NOT EXISTS checkin_answers (
  id TEXT PRIMARY KEY,
  checkin_id TEXT NOT NULL REFERENCES checkins(id) ON DELETE CASCADE,
  question_key TEXT NOT NULL,
  number_value REAL,
  text_value TEXT
);
