CREATE TABLE IF NOT EXISTS foods (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL,
  protein_g REAL NOT NULL,
  carbs_g REAL NOT NULL,
  fat_g REAL NOT NULL,
  fibre_g REAL,
  basis_qty REAL NOT NULL,
  basis_unit TEXT NOT NULL CHECK (basis_unit IN ('g', 'ml', 'each')),
  basis_label TEXT NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('raw', 'cooked', 'dry', 'as_sold')),
  label_kcal REAL,
  barcode TEXT UNIQUE,
  check_status TEXT,
  notes TEXT
);
