CREATE TABLE IF NOT EXISTS reader_feedback (
  id uuid PRIMARY KEY,
  reader_id uuid NOT NULL REFERENCES reader_libraries(reader_id) ON DELETE CASCADE,
  category text NOT NULL CHECK (category IN ('worked', 'stuck', 'idea')),
  stage text NOT NULL CHECK (stage IN ('getting_started', 'daily', 'reading', 'returning', 'reminder', 'offline', 'other')),
  note text NOT NULL CHECK (char_length(note) BETWEEN 5 AND 1000),
  contact_allowed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS reader_feedback_recent ON reader_feedback (created_at DESC);
CREATE INDEX IF NOT EXISTS reader_feedback_reader_recent ON reader_feedback (reader_id, created_at DESC);
