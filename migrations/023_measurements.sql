CREATE TABLE IF NOT EXISTS measurements (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  taken_on TEXT NOT NULL,
  neck REAL, shoulders REAL, chest REAL,
  arm_left REAL, arm_right REAL,
  forearm_left REAL, forearm_right REAL,
  waist REAL, hips REAL, glutes REAL,
  thigh_left REAL, thigh_right REAL,
  calf_left REAL, calf_right REAL
);
