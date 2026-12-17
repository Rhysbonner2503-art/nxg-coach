CREATE TABLE IF NOT EXISTS exercise_sets (
  id TEXT PRIMARY KEY,
  workout_exercise_id TEXT NOT NULL REFERENCES workout_exercises(id) ON DELETE CASCADE,
  set_number INTEGER NOT NULL,
  reps_min INTEGER,
  reps_max INTEGER,
  rest_seconds INTEGER,
  tempo TEXT,
  set_type TEXT NOT NULL DEFAULT 'Working'
);
