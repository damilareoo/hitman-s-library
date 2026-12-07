import { describe, expect, test } from 'bun:test'
import { watchAlertEmail } from './watch-alert'

const look = { capture: null, colors: ['#111111'], fonts: ['Inter'] }
const base = { siteName: 'Linear', siteSlug: 'linear-app', before: look, after: look }

describe('watchAlertEmail', () => {
  test('a Pro member gets no offer', () => {
    const m = watchAlertEmail(base)
    expect(m.html).not.toContain('free watch')
    expect(m.text).not.toContain('free watch')
  })
  test('the free watch carries the offer, in both parts', () => {
    const m = watchAlertEmail({ ...base, trial: true })
    expect(m.html).toContain('This was your free watch.')
    expect(m.html).toContain('https://hitmanslibrary.xyz/pro')
    expect(m.text).toContain('This was your free watch.')
  })
})
