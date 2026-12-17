CREATE TABLE IF NOT EXISTS prospects (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT,
  stage TEXT NOT NULL,
  deal_gbp REAL,
  notes TEXT
);
