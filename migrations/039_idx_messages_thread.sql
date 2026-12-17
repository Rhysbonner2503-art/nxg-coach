CREATE INDEX IF NOT EXISTS idx_messages_thread ON messages(thread_id, sent_at);
