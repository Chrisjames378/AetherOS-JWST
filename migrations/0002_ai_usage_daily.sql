CREATE TABLE IF NOT EXISTS ai_usage_daily (
  scope text NOT NULL,
  usage_date date NOT NULL,
  request_count integer NOT NULL DEFAULT 0 CHECK (request_count >= 0),
  PRIMARY KEY (scope, usage_date)
);
