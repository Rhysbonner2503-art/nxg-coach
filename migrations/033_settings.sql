CREATE TABLE IF NOT EXISTS settings (
  id TEXT PRIMARY KEY,
  business_name TEXT NOT NULL,
  coach_name TEXT NOT NULL,
  currency TEXT NOT NULL,
  weight_unit TEXT NOT NULL,
  measurement_unit TEXT NOT NULL,
  fluid_unit TEXT NOT NULL,
  week_starts TEXT NOT NULL,
  timezone TEXT NOT NULL,
  checkin_time TEXT NOT NULL,
  reminder TEXT NOT NULL,
  missed_after INTEGER NOT NULL,
  silent_after INTEGER NOT NULL,
  anchor_date TEXT NOT NULL,
  privacy_policy_url TEXT
);
