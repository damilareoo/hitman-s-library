import type { Metadata } from 'next'
import { LegalPage, type LegalSection } from '@/components/legal-page'

export const metadata: Metadata = {
  alternates: { canonical: '/refunds' },
  title: 'Refunds',
  description: "How refunds work for Hitman's Library Pro.",
}

const mail = <a className="underline underline-offset-2 hover:text-ink" href="mailto:hello@damilare.works">hello@damilare.works</a>

const SECTIONS: LegalSection[] = [
  {
    title: 'Payments are final',
    body: <>Pro is $3 a month, $29 a year, or $59 once for lifetime. It starts the moment you pay, so payments aren&apos;t refundable.</>,
  },
  {
    title: 'When we do refund',
    body: <>A duplicate charge, a billing mistake on our side, or anywhere the law requires it. Write to {mail} from the email you paid with, and we refund it through Bachs, our payment processor, to the card you paid with. A refunded lifetime payment ends lifetime Pro.</>,
  },
  {
    title: 'Cancel any time',
    body: <>Cancelling stops the next renewal. You keep Pro until the end of the period you paid for. Lifetime has nothing to cancel: it was one payment.</>,
  },
]

export default function RefundsPage() {
  return <LegalPage title="Refunds" lede="Simple, and clear before you pay" updated="December 27, 2026" sections={SECTIONS} />
}
