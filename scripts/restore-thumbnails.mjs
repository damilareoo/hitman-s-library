// Restore the card thumbnails Vercel Blob stopped serving (December 2026).
// These are sites with no capture of their own: the card shows their share
// image, re-encoded to webp. restore-media.mjs moved captures to R2 but left
// these behind, so 150 cards fell back to the site name.
//
//   node scripts/restore-thumbnails.mjs build    re-encodes each share image
//                                                into .media-out/thumbnails/
//   node scripts/restore-thumbnails.mjs upload   puts each file in R2 and points
//                                                the row at it
// Rows whose share image is gone are listed in .media-out/thumbs-failed.json
// for a fresh capture.
import { neon } from '@neondatabase/serverless'
import sharp from 'sharp'
import { execFileSync } from 'child_process'
import fs from 'fs'
import path from 'path'

const BUCKET = 'hitmans-library-media'
const ORIGIN = 'https://media.hitmanslibrary.xyz'
const OUT = '.media-out/thumbnails'
const MANIFEST = '.media-out/thumbs.json'
const FAILED = '.media-out/thumbs-failed.json'
const BLOCKED = '%blob.vercel-storage.com%'

const env = fs.readFileSync('.env.local', 'utf8')
const pick = k => env.match(new RegExp('^' + k + '=(.*)$', 'm'))[1].replace(/^["']|["']$/g, '')
const sql = neon(pick('DATABASE_URL'))
fs.mkdirSync(OUT, { recursive: true })
const manifest = fs.existsSync(MANIFEST) ? JSON.parse(fs.readFileSync(MANIFEST, 'utf8')) : {}
const save = () => fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 1))

// Same crop as backfill-thumbnails.mjs: centre 16:10, at most 640 wide.
async function encode(buf) {
  const meta = await sharp(buf).metadata()
  const iw = meta.width ?? 640, ih = meta.height ?? 400
  const boxW = Math.min(iw, Math.floor((ih * 16) / 10))
  const boxH = Math.min(ih, Math.floor((boxW * 10) / 16))
  return sharp(buf, { animated: false }).rotate()
    .extract({ left: Math.max(0, Math.floor((iw - boxW) / 2)), top: Math.max(0, Math.floor((ih - boxH) / 2)), width: boxW, height: boxH })
    .resize({ width: Math.min(640, boxW), withoutEnlargement: true }).webp({ quality: 80 }).toBuffer()
}

async function fetchImage(src) {
  const res = await fetch(src.replace(/^http:/, 'https:'), { signal: AbortSignal.timeout(20000), headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36' } })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const b = Buffer.from(await res.arrayBuffer())
  await sharp(b).metadata()
  return b
}

async function build() {
  const rows = await sql`SELECT id, source_url, thumbnail_url, screenshot_url, thumbnail_optimized_url FROM design_sources WHERE thumbnail_optimized_url LIKE ${BLOCKED} OR thumbnail_url LIKE ${BLOCKED} ORDER BY id`
  console.log(`${rows.length} thumbnails to rebuild`)
  const failed = []
  for (const r of rows) {
    if (manifest[r.id]) continue
    let buf = null, why = ''
    for (const src of [r.thumbnail_url, r.screenshot_url]) {
      if (!src?.startsWith('http') || src.includes('blob.vercel-storage.com')) continue
      try { buf = await fetchImage(src); break } catch (e) { why += `${e.message}; ` }
    }
    if (!buf) { failed.push({ id: r.id, url: r.source_url, why: why || 'no source' }); console.log(`fail ${r.id} ${why}`); continue }
    const key = `thumbnails/${path.basename(new URL(r.thumbnail_optimized_url || r.thumbnail_url).pathname)}`
    const file = path.join(OUT, path.basename(key))
    fs.writeFileSync(file, await encode(buf))
    manifest[r.id] = { id: r.id, key, file }
    save(); console.log(`ok   ${r.id}`)
  }
  fs.writeFileSync(FAILED, JSON.stringify(failed, null, 1))
  console.log(`built ${Object.keys(manifest).length}, failed ${failed.length}`)
}

async function upload() {
  const todo = Object.values(manifest).filter(e => !e.done)
  console.log(`${todo.length} files to upload`)
  for (const e of todo) {
    execFileSync('bunx', ['wrangler', 'r2', 'object', 'put', `${BUCKET}/${e.key}`, '--file', e.file,
      '--content-type', 'image/webp', '--cache-control', 'public, max-age=31536000, immutable', '--remote'], { stdio: 'ignore' })
    const url = `${ORIGIN}/${e.key}`
    await sql`UPDATE design_sources SET thumbnail_optimized_url = ${url} WHERE id = ${e.id} AND thumbnail_optimized_url LIKE ${BLOCKED}`
    await sql`UPDATE design_sources SET thumbnail_url = ${url} WHERE id = ${e.id} AND thumbnail_url LIKE ${BLOCKED}`
    e.done = url; save(); console.log(`up   ${e.id} ${url}`)
  }
}

const cmd = process.argv[2]
if (cmd === 'build') await build()
else if (cmd === 'upload') await upload()
else console.log('usage: node scripts/restore-thumbnails.mjs build|upload')
