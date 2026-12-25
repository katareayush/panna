CREATE TABLE IF NOT EXISTS reader_libraries (
  reader_id uuid PRIMARY KEY,
  state jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS reader_files (
  reader_id uuid NOT NULL REFERENCES reader_libraries(reader_id) ON DELETE CASCADE,
  file_id text NOT NULL,
  object_key text NOT NULL UNIQUE,
  content_type text NOT NULL,
  byte_size integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (reader_id, file_id),
  CONSTRAINT reader_files_size_check CHECK (byte_size > 0 AND byte_size <= 20971520)
);
