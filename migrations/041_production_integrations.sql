ALTER TABLE users ADD COLUMN IF NOT EXISTS demo_account INTEGER NOT NULL DEFAULT 0;
ALTER TABLE daily_logs ADD COLUMN IF NOT EXISTS resting_hr INTEGER;
ALTER TABLE daily_logs ADD COLUMN IF NOT EXISTS health_source TEXT;
ALTER TABLE checkin_photos ADD COLUMN IF NOT EXISTS media_id TEXT;

CREATE TABLE IF NOT EXISTS auth_tokens (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('magic', 'reset', 'invite')),
  expires_at TEXT NOT NULL,
  used_at TEXT
);

CREATE TABLE IF NOT EXISTS device_tokens (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token TEXT NOT NULL,
  platform TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (user_id, token)
);

CREATE TABLE IF NOT EXISTS media_objects (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  checkin_id TEXT REFERENCES checkins(id) ON DELETE SET NULL,
  kind TEXT NOT NULL CHECK (kind IN ('photo', 'video')),
  pose TEXT,
  purpose TEXT NOT NULL,
  storage_key TEXT NOT NULL,
  mime TEXT NOT NULL,
  bytes INTEGER NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS billing_plans (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  amount_pence INTEGER NOT NULL,
  interval TEXT NOT NULL CHECK (interval IN ('month', 'year')),
  active INTEGER NOT NULL DEFAULT 1,
  stripe_price_id TEXT
);

CREATE TABLE IF NOT EXISTS subscriptions (
  client_id TEXT PRIMARY KEY REFERENCES clients(id) ON DELETE CASCADE,
  plan_id TEXT REFERENCES billing_plans(id),
  status TEXT NOT NULL,
  stripe_customer_id TEXT,
  stripe_subscription_id TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS chase_log (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  chase_date TEXT NOT NULL,
  UNIQUE (client_id, kind, chase_date)
);

CREATE TABLE IF NOT EXISTS outbox (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  client_id TEXT,
  channel TEXT NOT NULL,
  payload TEXT NOT NULL,
  created_at TEXT NOT NULL
);
