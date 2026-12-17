CREATE TABLE IF NOT EXISTS supplement_items (
  id TEXT PRIMARY KEY,
  plan_id TEXT NOT NULL REFERENCES supplement_plans(id) ON DELETE CASCADE,
  supplement_id TEXT NOT NULL REFERENCES supplements(id),
  amount TEXT NOT NULL,
  timing TEXT,
  sort INTEGER NOT NULL
);
