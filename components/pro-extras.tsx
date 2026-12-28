// components/pro-extras.tsx
// Beside the membership card on /pro: each Pro feature as its own card,
// shown working on real library data rather than listed. Search by palette,
// font and contrast (a search already run on today's library), the library
// inside your AI tools (a real exchange; members get their setup card here),
// Watch and History (a real redesign the weekly check caught), and monthly
// trends (the colours and type new sites use). Each card names its feature
// in its header.
'use client'

import { CARD } from '@/components/member-card'
import { useAccount } from '@/lib/account-client'
import { AiToolsCard } from '@/components/ai-tools-card'
import { AiExchange, pickExchange } from '@/components/ai-exchange'
import { RefineDemo } from '@/components/refine-demo'
import { RedesignProof } from '@/components/redesign-proof'
import { TrendsProof } from '@/components/trends-proof'
import type { ProSample } from '@/lib/read/pro-sample'

export function ProExtras({ sample }: { sample: ProSample }) {
  const { pro } = useAccount()
  const exchange = pickExchange(sample.demo)

  return (
    <div id="what-you-get" className="min-w-0 flex flex-col gap-4 scroll-mt-16">
      <h2 className={CARD.label + ' px-1 lg:sr-only'}>{pro ? 'Yours, on today’s library' : 'What you get, shown on today’s library'}</h2>

      {sample.demo.length > 0 && <RefineDemo colours={sample.demo} />}

      {pro ? <div id="ai-tools" className="scroll-mt-16"><AiToolsCard /></div>
        : exchange && <AiExchange colour={exchange.colour} site={exchange.site} />}

      {sample.redesign ? <RedesignProof r={sample.redesign} /> : (
        <section className={CARD.shell}>
          <div className={CARD.head}><span>Watch and History</span></div>
          <div className={CARD.pad + ' py-4'}>
            <p className={CARD.title}>Know when a site redesigns</p>
            <p className={CARD.body + ' mt-1'}>Watch any site and get an email with its before and after. Each new look is kept in its History tab.</p>
          </div>
        </section>
      )}

      {sample.trend && <TrendsProof t={sample.trend} />}
    </div>
  )
}
