CREATE TABLE IF NOT EXISTS food_logs (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  log_date TEXT NOT NULL,
  meal_name TEXT,
  food_id TEXT NOT NULL REFERENCES foods(id),
  amount REAL NOT NULL
);
