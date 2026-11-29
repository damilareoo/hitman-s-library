// lib/beacon/parse.ts
// Pure helpers for our own visit counter: where a visit came from, what it
// was on, and whether it was a person at all. No I/O, so they are unit tested.

/** Referrer hosts, and ?ref= / utm_source values, grouped into one platform name. */
const PLATFORMS: [RegExp, string][] = [
  [/(^|\.)(x\.com|twitter\.com|t\.co)$|^(x|twitter|tw)$/, 'X'],
  [/(^|\.)(linkedin\.com|lnkd\.in)$|^(linkedin|li)$/, 'LinkedIn'],
  [/(^|\.)google\.[a-z.]+$|^google$/, 'Google'],
  [/(^|\.)(bing\.com)$|^bing$/, 'Bing'],
  [/(^|\.)duckduckgo\.com$|^(ddg|duckduckgo)$/, 'DuckDuckGo'],
  [/(^|\.)(chatgpt\.com|openai\.com)$|^chatgpt(\.com)?$/, 'ChatGPT'],
  [/(^|\.)(claude\.ai|anthropic\.com)$|^claude$/, 'Claude'],
  [/(^|\.)perplexity\.ai$|^perplexity$/, 'Perplexity'],
  [/(^|\.)producthunt\.com$|^(producthunt|ph)$/, 'Product Hunt'],
  [/(^|\.)(news\.ycombinator\.com)$|^(hn|hackernews)$/, 'Hacker News'],
  [/(^|\.)reddit\.com$|^reddit$/, 'Reddit'],
  [/(^|\.)(instagram\.com|l\.instagram\.com)$|^(instagram|ig)$/, 'Instagram'],
  [/(^|\.)(facebook\.com|fb\.com|l\.facebook\.com)$|^(facebook|fb)$/, 'Facebook'],
  [/(^|\.)(threads\.net|threads\.com)$|^threads$/, 'Threads'],
  [/(^|\.)bsky\.app$|^(bluesky|bsky)$/, 'Bluesky'],
  [/(^|\.)(github\.com)$|^github$/, 'GitHub'],
  [/(^|\.)(dribbble\.com)$|^dribbble$/, 'Dribbble'],
  [/(^|\.)(behance\.net)$|^behance$/, 'Behance'],
  [/(^|\.)(peerlist\.io)$|^peerlist$/, 'Peerlist'],
  [/(^|\.)(contra\.com)$|^contra$/, 'Contra'],
  [/(^|\.)(slack\.com)$|^slack$/, 'Slack'],
  [/(^|\.)(discord\.com|discord\.gg)$|^discord$/, 'Discord'],
  [/(^|\.)(whatsapp\.com|wa\.me)$|^whatsapp$/, 'WhatsApp'],
  [/(^|\.)(mail\.google\.com|outlook\.live\.com|outlook\.office\.com)$|^(email|newsletter)$/, 'Email'],
]

/**
 * Android apps report themselves as android-app://<package>, which reaches us
 * as a "host" like com.linkedin.android.
 */
const ANDROID_APPS: [RegExp, string][] = [
  [/^com\.linkedin\./, 'LinkedIn'],
  [/^com\.twitter\.|^com\.x\./, 'X'],
  [/^com\.instagram\./, 'Instagram'],
  [/^com\.facebook\./, 'Facebook'],
  [/^com\.reddit\./, 'Reddit'],
  [/^com\.slack/, 'Slack'],
  [/^com\.whatsapp/, 'WhatsApp'],
  [/^org\.telegram\./, 'Telegram'],
  [/^com\.discord/, 'Discord'],
  [/^com\.google\.android\.gm/, 'Email'],
  [/^com\.google\.android\.googlequicksearchbox/, 'Google'],
]

/** The platform an in-app browser belongs to, from agentOf().browser. */
const IN_APP: Record<string, string> = {
  'X app': 'X',
  'LinkedIn app': 'LinkedIn',
  'Instagram app': 'Instagram',
  'Facebook app': 'Facebook',
}

/**
 * The platform a visit came from, best evidence first: a campaign tag
 * (?utm_source=, ?ref=), then the referrer, then the app whose built-in
 * browser the visit is in (those often send no referrer at all).
 */
export function sourceOf(referrerHost: string | null, tag: string | null, ownHost = 'hitmanslibrary.xyz', browser?: string): string {
  const t = tag?.trim().toLowerCase()
  if (t) {
    for (const [re, name] of PLATFORMS) if (re.test(t)) return name
    return t.slice(0, 40)
  }
  const host = referrerHost?.toLowerCase().replace(/^www\./, '') ?? ''
  if (host && host !== ownHost && !host.endsWith('.' + ownHost)) {
    // Package names first: com.google.android.gm would otherwise read as Google.
    for (const [re, name] of ANDROID_APPS) if (re.test(host)) return name
    for (const [re, name] of PLATFORMS) if (re.test(host)) return name
    return host.slice(0, 60)
  }
  return (browser && IN_APP[browser]) || 'Direct'
}

const BOT = /bot|crawl|spider|slurp|headless|lighthouse|puppeteer|playwright|phantom|preview|facebookexternalhit|embedly|quora link|vercel|cloudflare|python|curl|wget|httpclient|axios|node-fetch|go-http/i

export function isBot(ua: string | null): boolean {
  return !ua || ua.length < 20 || BOT.test(ua) || AGENT_FETCH.test(ua)
}

/** AI assistants fetching a page for a person: not people, and their names carry no "bot". */
const AGENT_FETCH = /chatgpt-user|claude-user|perplexity-user|mistralai-user|duckassist/i

/** Known crawlers by name, most specific first, with the family the dashboard groups them in. */
const BOTS: [RegExp, string, BotFamily][] = [
  [/googlebot|google-inspectiontool|googleother/i, 'Googlebot', 'Search'],
  [/bingbot|bingpreview/i, 'Bingbot', 'Search'],
  [/applebot/i, 'Applebot', 'Search'],
  [/duckduckbot/i, 'DuckDuckBot', 'Search'],
  [/yandex/i, 'YandexBot', 'Search'],
  [/baiduspider/i, 'Baiduspider', 'Search'],
  [/gptbot/i, 'GPTBot (OpenAI)', 'AI'],
  [/oai-searchbot/i, 'OAI-SearchBot (OpenAI)', 'AI'],
  [/chatgpt-user/i, 'ChatGPT (for a person)', 'AI'],
  [/claudebot|claude-searchbot|anthropic-ai/i, 'ClaudeBot (Anthropic)', 'AI'],
  [/claude-user/i, 'Claude (for a person)', 'AI'],
  [/perplexitybot/i, 'PerplexityBot', 'AI'],
  [/perplexity-user/i, 'Perplexity (for a person)', 'AI'],
  [/ccbot/i, 'CCBot (Common Crawl)', 'AI'],
  [/bytespider/i, 'Bytespider (ByteDance)', 'AI'],
  [/amazonbot/i, 'Amazonbot', 'AI'],
  [/meta-externalagent|meta-externalfetcher/i, 'Meta AI', 'AI'],
  [/google-extended/i, 'Google-Extended', 'AI'],
  [/mistralai-user/i, 'Mistral (for a person)', 'AI'],
  [/twitterbot/i, 'X preview', 'Social'],
  [/linkedinbot/i, 'LinkedIn preview', 'Social'],
  [/facebookexternalhit|facebookcatalog/i, 'Facebook preview', 'Social'],
  [/slackbot|slack-imgproxy/i, 'Slack preview', 'Social'],
  [/discordbot/i, 'Discord preview', 'Social'],
  [/whatsapp/i, 'WhatsApp preview', 'Social'],
  [/telegrambot/i, 'Telegram preview', 'Social'],
  [/redditbot/i, 'Reddit preview', 'Social'],
  [/pinterest/i, 'Pinterest', 'Social'],
  [/ahrefsbot/i, 'AhrefsBot', 'Tools'],
  [/semrushbot/i, 'SemrushBot', 'Tools'],
  [/mj12bot/i, 'MJ12bot', 'Tools'],
  [/dotbot/i, 'DotBot', 'Tools'],
  [/uptimerobot|pingdom|statuscake|better ?uptime/i, 'Uptime monitor', 'Tools'],
  [/lighthouse|pagespeed|gtmetrix/i, 'Speed test', 'Tools'],
  [/headless|puppeteer|playwright|phantom/i, 'Headless browser', 'Tools'],
  [/python|curl|wget|httpclient|axios|node-fetch|go-http|okhttp|java\//i, 'Script', 'Tools'],
]

export type BotFamily = 'Search' | 'AI' | 'Social' | 'Tools' | 'Other'

/** Which crawler a request is, or null for a person. */
export function botOf(ua: string | null): { bot: string; family: BotFamily } | null {
  if (!isBot(ua)) return null
  if (!ua) return { bot: 'No user agent', family: 'Other' }
  for (const [re, bot, family] of BOTS) if (re.test(ua)) return { bot, family }
  const named = ua.match(/([A-Za-z][\w.-]*(?:bot|crawler|spider))/i)?.[1]
  return { bot: named ? named.slice(0, 40) : 'Other crawler', family: 'Other' }
}

export interface Agent { device: 'Mobile' | 'Tablet' | 'Desktop'; browser: string; os: string }

export function agentOf(ua: string): Agent {
  const tablet = /iPad|Tablet|(Android(?!.*Mobile))/i.test(ua)
  const mobile = !tablet && /Mobi|iPhone|iPod|Android/i.test(ua)
  const os =
    /iPhone|iPad|iPod/.test(ua) ? 'iOS'
    : /Android/.test(ua) ? 'Android'
    : /Mac OS X|Macintosh/.test(ua) ? 'macOS'
    : /Windows/.test(ua) ? 'Windows'
    : /CrOS/.test(ua) ? 'ChromeOS'
    : /Linux/.test(ua) ? 'Linux'
    : 'Other'
  // In-app browsers first: they say Safari or Chrome too.
  const browser =
    /\bTwitter|TwitterAndroid/i.test(ua) ? 'X app'
    : /LinkedInApp/i.test(ua) ? 'LinkedIn app'
    : /Instagram/i.test(ua) ? 'Instagram app'
    : /FBAN|FBAV/i.test(ua) ? 'Facebook app'
    : /Dia\//.test(ua) ? 'Dia'
    : /Arc\//.test(ua) ? 'Arc'
    : /Edg\//.test(ua) ? 'Edge'
    : /OPR\/|Opera/.test(ua) ? 'Opera'
    : /Brave/i.test(ua) ? 'Brave'
    : /SamsungBrowser/.test(ua) ? 'Samsung'
    : /Firefox|FxiOS/.test(ua) ? 'Firefox'
    : /Chrome|CriOS/.test(ua) ? 'Chrome'
    : /Safari/.test(ua) ? 'Safari'
    : 'Other'
  return { device: tablet ? 'Tablet' : mobile ? 'Mobile' : 'Desktop', browser, os }
}

/** Names a teammate may be tagged with: short, plain. */
export function cleanTeamName(n: unknown): string | null {
  if (typeof n !== 'string') return null
  const s = n.trim().replace(/\s+/g, ' ')
  return /^[\p{L}\p{N} ._-]{1,24}$/u.test(s) ? s : null
}

/** Clamp a string from the browser before it reaches the database. */
export function clip(v: unknown, max: number): string | null {
  if (typeof v !== 'string' && typeof v !== 'number') return null
  const s = String(v).trim()
  return s ? s.slice(0, max) : null
}
