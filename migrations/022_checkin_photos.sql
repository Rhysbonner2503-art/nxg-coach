CREATE TABLE IF NOT EXISTS checkin_photos (
  id TEXT PRIMARY KEY,
  checkin_id TEXT NOT NULL REFERENCES checkins(id) ON DELETE CASCADE,
  pose TEXT NOT NULL,
  svg TEXT,
  image_data TEXT
);
