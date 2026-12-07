# Pro: a free try, then the offer in place

Decided 2026-12-07. Plan page: https://claude.ai/artifact/TNVfT1QabeVtGWiRsVojW9

## Why

Pro is locked properly on the server, but on Dec 7 there was 1 outside account and 0 checkouts. Every
lock sent people to /pro, away from what they were doing, and signed-out visitors hit a dead stop after
signing in. Nobody had seen a Pro feature work before being asked to pay.

## Decisions

- One free use of each Pro feature, per account, for good (not monthly). Free stays as it is.
- Refine: the first search returns full results. Re-running that same search keeps working. Any other
  search is locked, and the server still says how many sites matched.
- History: the first site whose History tab is opened shows its whole timeline, for good.
  Other sites are locked.
- Watch: the first site watched is tracked for real, and its redesign email carries the offer.
  Unwatching is always allowed; watching another site is locked.
- The try is stored in `pro_tries` (user, feature, subject), keyed per account so cookies can't reset it.
- A locked second use opens the Pro offer anchored to the control pressed, with checkout in the Bachs
  overlay. When the webhook lands, the account turns Pro and the locked view fills in.
- Signed out: the controls say "Sign in to try it free". Refine and History keep their state in the URL,
  so the sign-in round trip lands on the same search or tab. Watch remembers the site for 30 minutes.
- Saves: after the 3rd heart or set item, signed-out visitors see the Saved menu open once, whose footer
  already reads "Sign in to keep these everywhere". Saving still works without an account.
- Not doing: a sign-up wall on arrival; sign-in before token export (held back).

## Counting

Events into our own counter: `pro_lock_seen`, `pro_try_used`, `pro_offer_opened`, `checkout_opened`,
`upgraded`, each with the surface (refine, history, watch). The admin funnel gains "Hit a Pro lock",
"Used a free try" and "Opened the Pro offer".

## Check

On 2027-02-01, read accounts, tries and payments, and pick from the table on the plan page.
