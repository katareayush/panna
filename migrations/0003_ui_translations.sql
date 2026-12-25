CREATE TABLE IF NOT EXISTS ui_translations (
  language_code text NOT NULL,
  version integer NOT NULL,
  copy jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (language_code, version)
);
