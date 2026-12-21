ALTER TABLE "chat_messages" ADD COLUMN IF NOT EXISTS "request_ip" TEXT;
CREATE INDEX IF NOT EXISTS "chat_messages_request_ip_created_at_idx" ON "chat_messages" ("request_ip", "created_at");
CREATE INDEX IF NOT EXISTS "chat_messages_session_id_created_at_idx" ON "chat_messages" ("session_id", "created_at");
