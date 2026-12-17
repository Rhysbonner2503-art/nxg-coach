CREATE INDEX IF NOT EXISTS idx_checkins_client ON checkins(client_id, due_on);
