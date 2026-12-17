CREATE TABLE IF NOT EXISTS plan_days (
  id TEXT PRIMARY KEY,
  plan_id TEXT NOT NULL REFERENCES nutrition_plans(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  sort INTEGER NOT NULL,
  claimed_kcal REAL,
  claimed_protein REAL,
  claimed_carbs REAL,
  claimed_fat REAL,
  claimed_fibre REAL
);
