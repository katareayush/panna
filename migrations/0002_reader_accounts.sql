CREATE TABLE IF NOT EXISTS reader_accounts (
  user_id text PRIMARY KEY,
  reader_id uuid NOT NULL UNIQUE REFERENCES reader_libraries(reader_id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
