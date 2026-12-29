CREATE TABLE IF NOT EXISTS api_rate_limits (
  scope text NOT NULL,
  subject_hash char(64) NOT NULL,
  window_start timestamptz NOT NULL,
  hits bigint NOT NULL DEFAULT 0,
  PRIMARY KEY (scope, subject_hash, window_start)
);

CREATE INDEX IF NOT EXISTS api_rate_limits_window_start_idx ON api_rate_limits (window_start);
