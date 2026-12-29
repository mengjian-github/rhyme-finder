-- Session, identity and payment tables the platform auth/relay modules and
-- the site's own fallback session routes read. Applied to both the preview
-- and the production database (npx wrangler d1 migrations apply DB --env …).
CREATE TABLE IF NOT EXISTS shipsite_sessions (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL,
  user_sub TEXT NOT NULL,
  user_email TEXT,
  expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_shipsite_sessions_token_hash ON shipsite_sessions(token_hash);
CREATE TABLE IF NOT EXISTS shipsite_auth_identities (
  sub TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  user_sub TEXT NOT NULL,
  name TEXT,
  picture TEXT,
  created_at_ms INTEGER NOT NULL,
  updated_at_ms INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_shipsites_auth_identities_email ON shipsite_auth_identities(email);
CREATE TABLE IF NOT EXISTS shipsite_entitlements (
  subject TEXT PRIMARY KEY,
  user_sub TEXT NOT NULL,
  plan_key TEXT NOT NULL,
  subscription_id TEXT,
  current_period_end TEXT NOT NULL,
  order_id TEXT NOT NULL,
  mode TEXT NOT NULL,
  provider TEXT NOT NULL DEFAULT 'stripe',
  status TEXT NOT NULL DEFAULT 'active'
);
CREATE TABLE IF NOT EXISTS shipsite_pay_orders (
  id TEXT PRIMARY KEY,
  user_sub TEXT NOT NULL,
  plan TEXT NOT NULL,
  subscription_id TEXT,
  payment_id TEXT,
  amount_minor INTEGER NOT NULL,
  currency TEXT NOT NULL,
  mode TEXT NOT NULL,
  status TEXT NOT NULL,
  provider TEXT NOT NULL DEFAULT 'stripe',
  updated_at_ms INTEGER NOT NULL
);
