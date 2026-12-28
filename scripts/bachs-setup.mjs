#!/usr/bin/env node
// scripts/bachs-setup.mjs
//
// Connects Hitman's Library Pro to Bachs, using BACHS_API_KEY from .env.local
// (sk_sandbox_… for testing, sk_live_… for real money; the key picks the API):
//   1. finds the Pro products ($3 a month, $29 a year, and founding lifetime
//      at $59 once, a product with no billing cycle), creating any missing
//   2. registers the webhook endpoint (once) and adds any missing event
//      types: subscription changes, the two lifetime payment events
//      (checkout.completed, collection.succeeded) and refund.paid
//   3. stores BACHS_API_KEY, BACHS_WEBHOOK_SECRET, BACHS_PRO_MONTHLY,
//      BACHS_PRO_YEARLY and BACHS_PRO_LIFETIME as Worker secrets, piped in,
//      never printed
//   4. only with --archive-old: archives every other active Pro product
//      (the old $5 / $48). Existing subscribers keep their price; nobody
//      new can buy it. Without the flag it lists them and changes nothing.
// Safe to run again. Needs a key with products, webhooks, payments and
// customers access. --dry-run reads and prints the plan, and writes nothing
// (no products, webhook changes or secrets).
//
//   node scripts/bachs-setup.mjs --dry-run
//   node scripts/bachs-setup.mjs
//   node scripts/bachs-setup.mjs --archive-old
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'

const env = Object.fromEntries(readFileSync('.env.local', 'utf8').split('\n')
  .map(l => l.match(/^\s*([A-Z0-9_]+)\s*=\s*"?([^"\n]*)"?\s*$/)).filter(Boolean).map(m => [m[1], m[2]]))
const KEY = env.BACHS_API_KEY
if (!KEY || !/^sk_(sandbox|live)_/.test(KEY)) { console.error('Put BACHS_API_KEY=sk_sandbox_… (or sk_live_…) in .env.local first.'); process.exit(1) }
const live = KEY.startsWith('sk_live_')
const DRY = process.argv.includes('--dry-run')
const ARCHIVE_OLD = process.argv.includes('--archive-old')
const BASE = live ? 'https://api.bachs.io' : 'https://sandbox-api.bachs.io'
const HOOK = 'https://hitmanslibrary.xyz/api/bachs/webhook'
const EVENTS = [
  'customer.subscription.created', 'customer.subscription.updated', 'customer.subscription.deleted',
  'checkout.completed', 'collection.succeeded', 'refund.paid',
]
// interval null: a one-time product (no billing_cycle). A product's cycle
// can't change once set, so new prices are new products.
const PLANS = [
  { secret: 'BACHS_PRO_MONTHLY', interval: 'month', amount: '3.00', key: 'hl-pro-month', name: "Hitman's Library Pro (monthly)" },
  { secret: 'BACHS_PRO_YEARLY', interval: 'year', amount: '29.00', key: 'hl-pro-year', name: "Hitman's Library Pro (yearly)" },
  { secret: 'BACHS_PRO_LIFETIME', interval: null, amount: '59.00', key: 'hl-pro-lifetime', name: "Hitman's Library Pro (founding lifetime)" },
]

async function api(method, path, body) {
  const res = await fetch(BASE + path, {
    method, headers: { Authorization: `Bearer ${KEY}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(`${method} ${path} → ${res.status} ${json?.error_code ?? ''} ${json?.detail ?? ''}`.trim())
  return json
}
function store(name, value) {
  const r = spawnSync('./node_modules/.bin/wrangler', ['secret', 'put', name], { input: value, encoding: 'utf8' })
  console.log(r.status === 0 ? `  ${name} stored in the Worker` : `  ${name} NOT stored: ${(r.stderr || '').split('\n').find(Boolean) ?? 'wrangler failed'}`)
  return r.status === 0
}

console.log(`Bachs ${live ? 'LIVE' : 'sandbox'}${DRY ? ' (dry run: nothing is written)' : ''}`)

// 1. Products
const { items: products = [] } = await api('GET', '/v1/products?limit=100')
const ids = {}
const label = plan => plan.interval ? `${plan.interval}ly` : 'lifetime'
const matches = (p, plan) => p.status === 'active' && p.price?.currency === 'USD' && Number(p.price?.amount) === Number(plan.amount)
  && (plan.interval ? p.billing_cycle?.interval === plan.interval && (p.billing_cycle?.frequency ?? 1) === 1 : !p.billing_cycle)
for (const plan of PLANS) {
  const found = products.find(p => matches(p, plan))
  if (found) { ids[plan.secret] = found.id; console.log(`  ${label(plan)} $${plan.amount}: using ${found.id} (${found.name})`); continue }
  if (DRY) { console.log(`  ${label(plan)} $${plan.amount}: would create`); continue }
  const made = await api('POST', '/v1/products', {
    name: plan.name, description: 'Every style in the library, ready to build with.',
    price: { currency: 'USD', amount: plan.amount },
    ...(plan.interval ? { billing_cycle: { interval: plan.interval, frequency: 1 } } : {}),
    metadata: { key: plan.key },
  })
  ids[plan.secret] = made.id
  console.log(`  ${label(plan)} $${plan.amount}: created ${made.id}`)
}

// Older Pro products still on sale: ours by metadata key or name, not one of the above.
const keep = new Set(Object.values(ids))
const old = products.filter(p => p.status === 'active' && !keep.has(p.id)
  && (String(p.metadata?.key ?? '').startsWith('hl-pro-') || String(p.name ?? '').startsWith("Hitman's Library Pro")))
for (const p of old) {
  if (!ARCHIVE_OLD || DRY) { console.log(`  old: ${p.id} (${p.name}, ${p.price?.amount} ${p.price?.currency}) still active${DRY ? '' : '; pass --archive-old to archive'}`); continue }
  await api('POST', `/v1/products/${p.id}/archive`)
  console.log(`  old: archived ${p.id} (${p.name})`)
}

// 2. Webhook endpoint (the signing secret comes back once on create, or from /secret)
let secret = null
const { items: hooks = [] } = await api('GET', '/v1/webhooks/endpoints?limit=100')
const hook = hooks.find(h => h.url === HOOK)
if (DRY) {
  const missing = hook ? EVENTS.filter(e => !(hook.event_types ?? []).includes(e)) : EVENTS
  console.log(`  webhook: ${hook ? `registered (${hook.endpoint_id})` : 'would register'}${missing.length ? `; would add ${missing.join(', ')}` : ''}`)
  console.log('Dry run: no products, webhook or secrets changed.')
  process.exit(0)
}
if (hook) {
  const missing = EVENTS.filter(e => !(hook.event_types ?? []).includes(e))
  if (missing.length) await api('PATCH', `/v1/webhooks/endpoints/${hook.endpoint_id}`, { event_types: [...new Set([...(hook.event_types ?? []), ...EVENTS])] })
  const s = await api('GET', `/v1/webhooks/endpoints/${hook.endpoint_id}/secret`)
  secret = s.signing_secret ?? s.secret ?? null
  console.log(`  webhook: already registered (${hook.endpoint_id})`)
} else {
  const made = await api('POST', '/v1/webhooks/endpoints', { name: "Hitman's Library Pro", url: HOOK, event_types: EVENTS, event_source: 'account' })
  secret = made.signing_secret ?? null
  console.log(`  webhook: registered ${made.endpoint_id}`)
}
if (!secret?.startsWith('whsec_')) { console.error('  webhook signing secret not returned; copy it from the Bachs developer portal and run: npx wrangler secret put BACHS_WEBHOOK_SECRET'); }

// 3. Worker secrets
let ok = store('BACHS_API_KEY', KEY)
if (secret?.startsWith('whsec_')) ok = store('BACHS_WEBHOOK_SECRET', secret) && ok
for (const plan of PLANS) ok = store(plan.secret, ids[plan.secret]) && ok
console.log(ok ? 'Done.' : 'Finished with errors above.')
