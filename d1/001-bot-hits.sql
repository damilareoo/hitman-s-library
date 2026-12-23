-- Crawler counts, one row per UTC day, bot and path (lib/edge/bot-count.ts).
-- Lives in Cloudflare D1 (binding BOT_DB), never Neon: crawlers arrive around
-- the clock and each Postgres write kept the Neon compute awake.
CREATE TABLE IF NOT EXISTS bot_hits (
  day    TEXT    NOT NULL,
  bot    TEXT    NOT NULL,
  family TEXT    NOT NULL,
  path   TEXT    NOT NULL,
  n      INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (day, bot, path)
);
CREATE INDEX IF NOT EXISTS bot_hits_day ON bot_hits (day);
