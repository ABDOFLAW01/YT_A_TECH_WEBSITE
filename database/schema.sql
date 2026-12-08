CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  display_name text NOT NULL,
  role text NOT NULL DEFAULT 'user' CHECK (role IN ('admin', 'user')),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS download_events (
  id bigserial PRIMARY KEY,
  platform text NOT NULL CHECK (platform IN ('windows', 'android', 'macos-arm64', 'macos-x64', 'linux-deb', 'linux-rpm')),
  ip_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ai_usage (
  id bigserial PRIMARY KEY,
  ip_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS download_events_created_idx ON download_events (created_at DESC);
CREATE INDEX IF NOT EXISTS download_events_ip_created_idx ON download_events (ip_hash, created_at DESC);
CREATE INDEX IF NOT EXISTS ai_usage_ip_created_idx ON ai_usage (ip_hash, created_at DESC);
