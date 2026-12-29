-- Site measurement events (owner-accounts.md "Events"): task_start,
-- task_complete, export and page_view, reported by the site's own events
-- endpoint. Preview and production each keep their own rows in their own
-- database; no delete triggers (the 90-day purge needs separate owner
-- consent).
CREATE TABLE IF NOT EXISTS shipsite_events (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  path TEXT NOT NULL DEFAULT '',
  props TEXT NOT NULL DEFAULT '{}',
  occurred_at TEXT NOT NULL,
  sid TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_shipsite_events_name_time ON shipsite_events (name, occurred_at);
CREATE INDEX IF NOT EXISTS idx_shipsite_events_sid_time ON shipsite_events (sid, occurred_at);
CREATE INDEX IF NOT EXISTS idx_shipsite_events_path_time ON shipsite_events (path, occurred_at);
