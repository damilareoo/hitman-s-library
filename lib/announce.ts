// lib/announce.ts
// One polite live region for the whole site, made on first use. A visual
// confirmation ("Copied", a check) says nothing to a screen reader; this
// does, without a toast for sighted people.
let region: HTMLElement | null = null

export function announce(message: string) {
  if (typeof document === 'undefined') return
  if (!region || !region.isConnected) {
    region = document.createElement('div')
    region.setAttribute('role', 'status')
    region.setAttribute('aria-live', 'polite')
    region.setAttribute('aria-atomic', 'true')
    region.style.cssText = 'position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0'
    document.body.appendChild(region)
  }
  // Clearing first makes the same message twice in a row read twice.
  region.textContent = ''
  const r = region
  setTimeout(() => { r.textContent = message }, 30)
}
