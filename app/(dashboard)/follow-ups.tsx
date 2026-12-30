'use client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { FirmRow } from './sponsors/firm-row'
import type { Sponsor } from '@/lib/sponsors'

export function FollowUps({ firms }: { firms: Sponsor[] }) {
  return (
    <Card>
      <CardHeader className="pb-3"><CardTitle className="text-base">My sponsor follow-ups <span className="text-xs font-normal text-[#5B76A6]">{firms.length}</span></CardTitle></CardHeader>
      <CardContent className="divide-y divide-[#EEF3F8]">{firms.map((f) => <FirmRow key={f.id} firm={f} showStage showAction />)}</CardContent>
    </Card>
  )
}
