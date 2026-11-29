// scripts/prune-analytics.ts
// Weekly housekeeping for the analytics tables, run by the re-check workflow
// on GitHub's free minutes (never on the Worker). Speed samples and crawler
// counts older than the dashboard can show are deleted: the longest range is
// 90 days compared with the 90 before it, so anything past 200 days is unused.
// Page views (`hits`) are kept: they are small and feed the retention cohorts.
//
//   bun scripts/prune-analytics.ts          delete
//   bun scripts/prune-analytics.ts --dry    count only
import { getSql } from '@/lib/db'

const KEEP_DAYS = 200
const dry = process.argv.includes('--dry')
const sql = getSql()

const TABLES = [
  { table: 'vitals', where: `at < now() - make_interval(days => $1)` },
  { table: 'bot_hits', where: `day < current_date - $1::int` },
] as const

async function main() {
  for (const { table, where } of TABLES) {
    const rows = dry
      ? await sql.query(`SELECT count(*)::int AS n FROM ${table} WHERE ${where}`, [KEEP_DAYS])
      : await sql.query(`WITH gone AS (DELETE FROM ${table} WHERE ${where} RETURNING 1) SELECT count(*)::int AS n FROM gone`, [KEEP_DAYS])
    console.log(`${table}: ${dry ? 'would delete' : 'deleted'} ${(rows[0] as { n: number }).n} rows older than ${KEEP_DAYS} days`)
  }
}

main().catch(err => { console.error(err); process.exit(1) })
