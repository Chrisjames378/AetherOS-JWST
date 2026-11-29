-- AetherOS JWST baseline PostgreSQL schema.
-- Apply only to a disposable/test database until the target schema has been reviewed.
-- This migration is intentionally idempotent for fresh environments; it does not
-- alter existing columns or silently reconcile an already-drifted production schema.

CREATE TABLE IF NOT EXISTS users (
  id serial PRIMARY KEY,
  uid text NOT NULL UNIQUE,
  email text NOT NULL,
  display_name text,
  photo_url text,
  created_at timestamp DEFAULT now()
);

CREATE TABLE IF NOT EXISTS observations (
  id serial PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users(id),
  target_name text NOT NULL,
  target_id text NOT NULL,
  category text NOT NULL,
  notes text NOT NULL,
  wavelength_band text DEFAULT 'Near-Infrared (NIRCam)',
  snr_ratio text DEFAULT '38.4 dB',
  created_at timestamp DEFAULT now()
);

CREATE TABLE IF NOT EXISTS custom_targets (
  id serial PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users(id),
  name text NOT NULL,
  ra_deg text NOT NULL,
  dec_deg text NOT NULL,
  distance_ly text NOT NULL,
  description text,
  created_at timestamp DEFAULT now()
);

CREATE INDEX IF NOT EXISTS observations_user_created_idx
  ON observations (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS custom_targets_user_created_idx
  ON custom_targets (user_id, created_at DESC);
