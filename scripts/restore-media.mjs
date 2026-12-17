// Restore the screenshots Vercel Blob stopped serving (December 2026: "Your
// store is blocked"), into the R2 bucket served from media.hitmanslibrary.xyz.
//
// The old files cannot be read back, so each site is captured again, with the
// same settings as scripts/recapture.mjs.
//
//   node scripts/restore-media.mjs capture   shoots every blocked desktop and
//                                            mobile capture into .media-out/
//                                            (resumable; safe to rerun)
//   node scripts/restore-media.mjs upload    puts each file in R2 with wrangler,
//                                            then points the row, and its current
//                                            history snapshot, at the new URL
import { neon } from '@neondatabase/serverless'
import puppeteer from 'puppeteer'
import sharp from 'sharp'
import { execFileSync } from 'child_process'
import fs from 'fs'
import path from 'path'

const BUCKET = 'hitmans-library-media'
const ORIGIN = 'https://media.hitmanslibrary.xyz'
const OUT = '.media-out'
const MANIFEST = path.join(OUT, 'manifest.json')
const BLOCKED = '%blob.vercel-storage.com%'

const env = fs.readFileSync('.env.local', 'utf8')
const pick = k => env.match(new RegExp('^' + k + '=(.*)$', 'm'))[1].replace(/^["']|["']$/g, '')
const sql = neon(pick('DATABASE_URL'))

const DESKTOP_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
const MOBILE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
const MAX_DEVICE_PIXELS = 15000

fs.mkdirSync(path.join(OUT, 'screenshots'), { recursive: true })
const manifest = fs.existsSync(MANIFEST) ? JSON.parse(fs.readFileSync(MANIFEST, 'utf8')) : {}
const save = () => fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 1))

async function autoScroll(page, step) {
  await page.evaluate(async step => {
    await new Promise(resolve => {
      let y = 0, n = 0
      const id = setInterval(() => {
        const maxY = document.documentElement.scrollHeight
        y = Math.min(y + step, maxY); window.scrollTo(0, y)
        if (y >= maxY || ++n > 120) { clearInterval(id); window.scrollTo(0, 0); resolve() }
      }, 80)
    })
  }, step).catch(() => {})
}

async function captureClamped(page, quality) {
  const { scrollWidth, scrollHeight, viewportWidth, dpr } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth, scrollHeight: document.documentElement.scrollHeight,
    viewportWidth: window.innerWidth, dpr: window.devicePixelRatio || 1,
  }))
  const budget = Math.floor(MAX_DEVICE_PIXELS / Math.max(dpr, 1))
  const width = scrollWidth > viewportWidth * 1.5 ? viewportWidth : Math.min(scrollWidth, budget)
  const height = Math.min(scrollHeight, budget)
  if (scrollWidth <= budget && scrollHeight <= budget && width === scrollWidth) return page.screenshot({ fullPage: true, type: 'webp', quality })
  return page.screenshot({ type: 'webp', quality, captureBeyondViewport: true, clip: { x: 0, y: 0, width, height, scale: 1 } })
}

// One stuck page must not hold up the queue: give up on it after 90 seconds.
async function shoot(browser, url, which) {
  const page = await browser.newPage()
  let timer
  const limit = new Promise((_, no) => { timer = setTimeout(() => no(new Error('gave up after 90s')), 90000) })
  const job = shootPage(page, url, which)
  job.catch(() => {}) // it fails late once the page is closed under it
  try { return await Promise.race([job, limit]) }
  finally { clearTimeout(timer); await page.close().catch(() => {}) }
}

async function shootPage(page, url, which) {
  {
    if (which === 'mobile') { await page.setUserAgent(MOBILE_UA); await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true }) }
    else { await page.setUserAgent(DESKTOP_UA); await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 2 }) }
    try { await page.goto(url, { waitUntil: 'load', timeout: 30000 }) } catch (e) { if (page.url() === 'about:blank') throw e }
    await new Promise(r => setTimeout(r, 2500))
    await autoScroll(page, which === 'mobile' ? 300 : 400)
    await new Promise(r => setTimeout(r, 1000))
    const buffer = await captureClamped(page, which === 'mobile' ? 92 : 88)
    if (!buffer || buffer.length < 5000) throw new Error(`tiny buffer (${buffer?.length ?? 0}b)`)
    // Same test as validate-captures.mjs: one flat colour means nothing painted.
    const { channels } = await sharp(buffer).stats()
    const spread = channels.reduce((a, c) => a + c.stdev, 0) / channels.length
    if (spread < 3) throw new Error(`flat image (σ=${spread.toFixed(1)})`)
    return buffer
  }
}

async function capture() {
  // IDS=1,2 also re-captures named sites whose picture is broken for another reason.
  const ids = (process.env.IDS || '').split(',').filter(Boolean).map(Number)
  const rows = ids.length
    ? await sql`SELECT id, source_url, true AS d, mobile_screenshot_url IS NULL OR mobile_screenshot_url LIKE ${BLOCKED} AS m FROM design_sources WHERE id = ANY(${ids}::int[])`
    : await sql`SELECT id, source_url, screenshot_url LIKE ${BLOCKED} AS d, mobile_screenshot_url LIKE ${BLOCKED} AS m
    FROM design_sources WHERE screenshot_url LIKE ${BLOCKED} OR mobile_screenshot_url LIKE ${BLOCKED} ORDER BY id`
  const jobs = rows.flatMap(r => [r.d && [r, 'desktop'], r.m && [r, 'mobile']].filter(Boolean))
    .filter(([r, w]) => !manifest[`${r.id}:${w}`]?.file)
    .slice(0, Number(process.env.LIMIT) || Infinity)
  console.log(`${rows.length} sites, ${jobs.length} captures to take`)
  // Each worker drives its own browser with one page: pages that share a
  // browser render in the background and come out blank. A crashed browser is
  // replaced on the next job.
  const launch = () => puppeteer.launch({ headless: 'new', protocolTimeout: 60000, args: ['--no-sandbox', '--disable-dev-shm-usage'] })
  let i = 0
  const worker = async () => {
    let browser = await launch()
    while (i < jobs.length) {
      const [row, which] = jobs[i++]
      if (!browser.connected) browser = await launch()
      const host = new URL(row.source_url).hostname.replace(/\./g, '-')
      const key = `screenshots/${host}-${Date.now()}${which === 'mobile' ? '-mobile' : ''}.webp`
      try {
        const buf = await shoot(browser, row.source_url, which)
        fs.writeFileSync(path.join(OUT, key), buf)
        manifest[`${row.id}:${which}`] = { id: row.id, which, key, file: path.join(OUT, key) }
        save(); console.log(`ok   ${row.id} ${which} ${(buf.length / 1024).toFixed(0)}kb ${row.source_url}`)
      } catch (e) {
        manifest[`${row.id}:${which}`] = { id: row.id, which, error: String(e).slice(0, 120) }
        save(); console.log(`FAIL ${row.id} ${which} ${row.source_url}: ${String(e).slice(0, 80)}`)
      }
    }
    await browser.close().catch(() => {})
  }
  await Promise.all(Array.from({ length: Number(process.env.WORKERS) || 3 }, worker))
  const all = Object.values(manifest)
  console.log(`done: ${all.filter(e => e.file).length} saved, ${all.filter(e => e.error).length} failed`)
}

// Uploads are tracked in their own file, so this can run while capture is
// still writing the manifest.
async function upload() {
  const DONE = path.join(OUT, 'uploaded.json')
  const done = fs.existsSync(DONE) ? JSON.parse(fs.readFileSync(DONE, 'utf8')) : {}
  const todo = Object.values(manifest).filter(e => e.file && !done[`${e.id}:${e.which}`]).slice(0, Number(process.env.LIMIT) || Infinity)
  console.log(`${todo.length} files to upload`)
  for (const e of todo) {
    execFileSync('bunx', ['wrangler', 'r2', 'object', 'put', `${BUCKET}/${e.key}`, '--file', e.file,
      '--content-type', 'image/webp', '--cache-control', 'public, max-age=31536000, immutable', '--remote'], { stdio: 'ignore' })
    const url = `${ORIGIN}/${e.key}`
    const col = e.which === 'mobile' ? 'mobile_screenshot_url' : 'screenshot_url'
    const [row] = await sql.query(`SELECT ${col} AS old, current_extraction_id AS hid FROM design_sources WHERE id = $1`, [e.id])
    await sql.query(`UPDATE design_sources SET ${col} = $1 WHERE id = $2`, [url, e.id])
    // The current history snapshot showed the same blocked file; point it at the new one.
    if (row?.hid) await sql.query(`UPDATE extraction_history SET ${col} = $1 WHERE id = $2 AND ${col} = $3`, [url, row.hid, row.old])
    // The optimised card thumbnail was cut from the old capture; clear it so the
    // card falls back to the new capture until thumbnails are rebuilt.
    if (e.which === 'desktop') await sql.query(`UPDATE design_sources SET thumbnail_optimized_url = NULL WHERE id = $1 AND thumbnail_optimized_url LIKE $2`, [e.id, BLOCKED])
    done[`${e.id}:${e.which}`] = url; fs.writeFileSync(DONE, JSON.stringify(done, null, 1)); console.log(`up   ${e.id} ${e.which} ${url}`)
  }
}

const cmd = process.argv[2]
if (cmd === 'capture') await capture()
else if (cmd === 'upload') await upload()
else console.log('usage: node scripts/restore-media.mjs capture|upload')
