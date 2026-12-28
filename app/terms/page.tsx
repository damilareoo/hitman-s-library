import type { Metadata } from 'next'
import { LegalPage, type LegalSection } from '@/components/legal-page'

export const metadata: Metadata = {
  alternates: { canonical: '/terms' },
  title: 'Terms',
  description: "The terms for using Hitman's Library and Hitman's Library Pro.",
}

const mail = <a className="underline underline-offset-2 hover:text-ink" href="mailto:hello@damilare.works">hello@damilare.works</a>

const SECTIONS: LegalSection[] = [
  {
    title: 'Who we are',
    body: <>Hitman&apos;s Library (hitmanslibrary.xyz) is run by Oluwadamilare Osofisan, an individual. You can reach us at {mail}.</>,
  },
  {
    title: 'The library',
    body: <>Browsing the library is free and needs no account. The sites shown belong to their owners. We show captures and measured colours and type for reference and study.</>,
  },
  {
    title: 'Accounts',
    body: <>An account is optional. Keep access to your email or Google account safe, since that is how you sign in. You can delete your account at any time from the privacy page.</>,
  },
  {
    title: 'Pro',
    body: <>Pro is a subscription, billed monthly or yearly. The price is the same everywhere and is charged in US dollars. It renews automatically until you cancel. Cancel any time from Manage subscription on the Pro page, or by writing to us; you keep Pro until the end of the period you paid for.</>,
  },
  {
    title: 'Lifetime',
    body: <>Lifetime is one payment for Pro with no renewals, offered to the first 100 members only. It covers Pro as it is offered over time, for as long as we run Hitman&apos;s Library. It belongs to your account and can&apos;t be transferred, and deleting your account ends it.</>,
  },
  {
    title: 'Payments',
    body: <>We sell Pro ourselves. Payments are processed by Bachs (bachs.io), and your card details go to Bachs, never to us. Payments are final, except for billing mistakes (see <a href="/refunds" className="underline underline-offset-2">Refunds</a>). Questions about a charge come to us at {mail}.</>,
  },
  {
    title: 'Colours, type and tokens',
    body: <>The library records the colours and type measured from public sites, and Pro hands them to your AI tools as design tokens. Use them as a starting point for your own work and for learning, not to copy a site: don&apos;t reproduce another site&apos;s logos, words, images or layouts, and license any paid font before you use it. Don&apos;t resell them or the library&apos;s data as a product, and respect the trademarks and copyright of the sites they come from.</>,
  },
  {
    title: 'Fair use',
    body: <>Don&apos;t scrape the library in bulk, try to get around limits, or interfere with the service. We may suspend accounts that do.</>,
  },
  {
    title: 'No warranty',
    body: <>The library is provided as is. Measurements can be wrong, and sites change after they are captured. To the extent the law allows, our liability is limited to what you paid us in the last twelve months.</>,
  },
  {
    title: 'Changes',
    body: <>If these terms change in a way that matters, we&apos;ll say so on the changelog and, for Pro members, by email before it takes effect.</>,
  },
]

export default function TermsPage() {
  return <LegalPage title="Terms" lede="The rules for using the library and Pro, in plain words" updated="December 27, 2026" sections={SECTIONS} />
}
