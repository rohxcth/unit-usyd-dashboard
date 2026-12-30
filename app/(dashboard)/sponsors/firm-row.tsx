'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { CheckButton } from '@/components/tasks/task-list'
import { cn } from '@/lib/utils'
import { send } from '@/lib/api'
import { fmtDay, today } from '@/lib/org'
import { FLAGS, STAGE_CONFIG, followUpOverdue, followUpSoon, getFirmColor, getFirmInitials, hasAction, isClosed, type Sponsor } from '@/lib/sponsors'

export function FirmLogo({ firm, size = 'h-9 w-9' }: { firm: Pick<Sponsor, 'name' | 'logo_url'>; size?: string }) {
  const [broken, setBroken] = useState(false)
  if (firm.logo_url && !broken) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={firm.logo_url} alt="" onError={() => setBroken(true)} className={cn(size, 'flex-shrink-0 rounded-lg border border-[#E2EBF4] bg-white object-contain p-0.5')} />
  }
  return <span aria-hidden className={cn(size, 'flex flex-shrink-0 items-center justify-center rounded-lg text-xs font-bold', getFirmColor(firm.name))}>{getFirmInitials(firm.name)}</span>
}

function FollowChip({ firm: f }: { firm: Sponsor }) {
  const [text, tone] = isClosed(f) ? [f.date_sent ? `sent ${fmtDay(f.date_sent)}` : '', 'plain']
    : f.flag === 'replyneeded' ? ['reply needed', 'late']
    : followUpOverdue(f) ? [`overdue ${fmtDay(f.follow_up_date!)}`, 'late']
    : f.follow_up_date ? [f.follow_up_date === today() ? 'due today' : `follow up ${fmtDay(f.follow_up_date)}`, followUpSoon(f) ? 'soon' : 'plain']
    : [FLAGS.find(([k]) => k === f.flag)?.[1].toLowerCase() ?? '', 'soon']
  if (!text) return null
  return <span className={cn('rounded-full px-2 py-0.5 text-xs font-medium', tone === 'late' ? 'bg-[#FFE0EB] text-[#C42B2A]' : tone === 'soon' ? 'bg-[#FFF5D9] text-[#9A6700]' : 'bg-[#F5F7FA] text-[#5B76A6]')}>{text}</span>
}

export function FirmRow({ firm: f, showStage, showAction, tasks }: {
  firm: Sponsor; showStage?: boolean; showAction?: boolean; tasks?: { count: number; who: string; late: boolean }
}) {
  const router = useRouter()
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null)
  async function done() {
    setBusy(true)
    const { error } = await send('POST', '/api/sponsors/done', { sponsorId: f.id })
    setBusy(false); setError(error); router.refresh()
  }
  return (
    <div className={cn('flex items-center gap-3 px-1 py-2.5', busy && 'opacity-60')}>
      {hasAction(f)
        ? <CheckButton on={false} disabled={busy} label={`Mark done: ${f.next_action || 'follow-up'} (${f.name})`} onClick={done} />
        : <span className="w-5 flex-shrink-0" />}
      <Link href={`/sponsors/${f.id}`} className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1 rounded-lg hover:text-[#0070A2]">
        <span className="flex min-w-[180px] flex-1 items-center gap-3">
          <FirmLogo firm={f} />
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold text-[#343C6A]">{f.name}</span>
            <span className="block text-xs text-[#5B76A6]">
              {[showStage && STAGE_CONFIG[f.status].label, showAction && f.next_action && `Next: ${f.next_action}`].filter(Boolean).join(' · ')}
              {tasks && <span className={cn(tasks.late && 'font-semibold text-[#C42B2A]')}>{showStage && ' · '}{tasks.count} task{tasks.count > 1 && 's'}: {tasks.who}</span>}
            </span>
            {error && <span role="alert" className="block text-xs text-[#C42B2A]">{error}</span>}
          </span>
        </span>
        {!showAction && <>
          <span className="w-32 truncate text-xs text-[#5B76A6]">{f.owner?.full_name ?? 'Unassigned'}</span>
          <span className="hidden w-36 truncate text-xs text-[#5B76A6] md:block">{f.contact_name || 'No contact'}</span>
        </>}
        <span className="text-right sm:min-w-[120px]"><FollowChip firm={f} /></span>
      </Link>
    </div>
  )
}
