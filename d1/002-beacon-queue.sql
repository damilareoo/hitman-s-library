-- Visits and page-speed numbers waiting to move to Neon (lib/beacon/queue.ts).
-- The Worker writes each beacon here instead of Neon, so visits never wake its
-- compute; the daily cron and the admin's analytics move them across in
-- batches. `row` is the JSON of one `hits` or `vitals` row, `at` included.
CREATE TABLE IF NOT EXISTS beacon_queue (
  id  INTEGER PRIMARY KEY AUTOINCREMENT,
  tbl TEXT    NOT NULL CHECK (tbl IN ('hits', 'vitals')),
  row TEXT    NOT NULL
);
