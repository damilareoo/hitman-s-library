-- 034: analytics v2. The UTM fields beyond the campaign, page speed from the
-- browser (Web Vitals), and crawler traffic counted at the edge. Re-runnable.

-- Raw utm_source / ?ref= as typed, utm_medium and utm_content, first hit of a visit only.
ALTER TABLE hits ADD COLUMN IF NOT EXISTS tag text;
ALTER TABLE hits ADD COLUMN IF NOT EXISTS medium text;
ALTER TABLE hits ADD COLUMN IF NOT EXISTS content text;
CREATE INDEX IF NOT EXISTS hits_session ON hits (session);

-- One row per measured Web Vital (LCP, INP, CLS, FCP, TTFB) per page load.
CREATE TABLE IF NOT EXISTS vitals (
  id       bigserial PRIMARY KEY,
  at       timestamptz NOT NULL DEFAULT now(),
  metric   text NOT NULL,
  value    real NOT NULL,
  rating   text,                       -- 'good', 'needs-improvement', 'poor'
  path     text,
  device   text,
  country  text,
  visitor  text
);
CREATE INDEX IF NOT EXISTS vitals_at ON vitals (at DESC);

-- Crawlers never run our beacon, so the Worker counts their page requests: one row per day, bot and page.
CREATE TABLE IF NOT EXISTS bot_hits (
  day     date NOT NULL DEFAULT current_date,
  bot     text NOT NULL,
  family  text NOT NULL,               -- 'Search', 'AI', 'Social', 'Tools', 'Other'
  path    text NOT NULL,
  n       integer NOT NULL DEFAULT 1,
  PRIMARY KEY (day, bot, path)
);
