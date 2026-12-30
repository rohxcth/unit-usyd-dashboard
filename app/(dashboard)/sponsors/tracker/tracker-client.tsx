'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, ChevronRight, ChevronLeft } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  type Sponsor, type SponsorStatus,
  STAGE_CONFIG, CATEGORIES, HOME_CHAPTER,
  getFirmColor, getFirmInitials,
} from '@/lib/sponsors'

const ALL_STAGES: SponsorStatus[] = [
  'first_draft', 'review_draft', 'find_contact', 'send_out',
  'sent_awaiting', 'reviewing', 'in_discussion', 'signed',
]

const STAGE_LABELS: Record<SponsorStatus, string> = {
  first_draft:   'First Draft',
  review_draft:  'Review Draft',
  find_contact:  'Find Contact',
  send_out:      'Send Out',
  sent_awaiting: 'Sent / Awaiting',
  reviewing:     'Reviewing',
  in_discussion: 'In Discussion',
  signed:        'Confirmed',
  invite:        'Invite',
  declined:      'Rejected',
}

export type TrackerSponsor = Pick<Sponsor, 'id' | 'name' | 'status' | 'category' | 'chapter' | 'owner'>

export function TrackerClient({ initialSponsors }: { initialSponsors: TrackerSponsor[] }) {
  const router = useRouter()
  // Only show firms that are in the pipeline (not declined or invite-only, and not another chapter's sponsor)
  const [sponsors, setSponsors] = useState<TrackerSponsor[]>(
    initialSponsors.filter((s) => ALL_STAGES.includes(s.status) && s.chapter === HOME_CHAPTER)
  )
  const [saving, setSaving] = useState<string | null>(null)
  const [categoryFilter, setCategoryFilter] = useState('all')

  const filtered = categoryFilter === 'all'
    ? sponsors
    : sponsors.filter((s) => s.category === categoryFilter)

  async function updateStatus(sponsorId: string, newStatus: SponsorStatus) {
    setSaving(sponsorId)
    const res = await fetch('/api/sponsors', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sponsorId, status: newStatus }),
    })
    if (res.ok) {
      setSponsors((prev) => prev.map((s) => s.id === sponsorId ? { ...s, status: newStatus } : s))
      router.refresh()
    }
    setSaving(null)
  }

  function advance(sponsor: TrackerSponsor) {
    const idx = ALL_STAGES.indexOf(sponsor.status)
    if (idx < ALL_STAGES.length - 1) updateStatus(sponsor.id, ALL_STAGES[idx + 1])
  }

  function retreat(sponsor: TrackerSponsor) {
    const idx = ALL_STAGES.indexOf(sponsor.status)
    if (idx > 0) updateStatus(sponsor.id, ALL_STAGES[idx - 1])
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4 flex-wrap">
        <Link href="/sponsors" className="text-[#718EBF] hover:text-[#343C6A] transition-colors">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div className="flex-1">
          <p className="text-sm text-[#718EBF]">{sponsors.length} firms in pipeline</p>
        </div>
        <div className="flex items-center gap-1">
          {['all', ...CATEGORIES].map((cat) => (
            <button key={cat} onClick={() => setCategoryFilter(cat)}
              className={cn('px-3 py-1.5 rounded-lg text-sm font-medium transition-colors',
                categoryFilter === cat ? 'bg-[#343C6A] text-white' : 'bg-[#F5F7FA] text-[#718EBF] hover:bg-slate-200 hover:text-[#343C6A]'
              )}
            >
              {cat === 'all' ? 'All' : cat}
            </button>
          ))}
        </div>
      </div>

      {/* Stage legend */}
      <div className="hidden md:flex items-center gap-0 overflow-x-auto pb-1">
        {ALL_STAGES.map((stage, i) => {
          const cfg = STAGE_CONFIG[stage]
          const isLast = i === ALL_STAGES.length - 1
          return (
            <div key={stage} className="flex items-center flex-shrink-0">
              <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium ${cfg.badge} ${cfg.text}`}>
                <span className="font-bold opacity-60">{i + 1}</span>
                <span>{STAGE_LABELS[stage]}</span>
              </div>
              {!isLast && <ChevronRight className="h-3 w-3 text-slate-300 mx-0.5 flex-shrink-0" />}
            </div>
          )
        })}
      </div>

      {/* Firm rows */}
      {filtered.length > 0 ? (
        <div className="space-y-2">
          {filtered.map((sponsor) => (
            <FirmRow
              key={sponsor.id}
              sponsor={sponsor}
              saving={saving === sponsor.id}
              onAdvance={() => advance(sponsor)}
              onRetreat={() => retreat(sponsor)}
            />
          ))}
        </div>
      ) : (
        <div className="text-center py-12 text-[#718EBF]">No firms in this category</div>
      )}
    </div>
  )
}

function FirmRow({ sponsor, saving, onAdvance, onRetreat }: {
  sponsor: TrackerSponsor
  saving: boolean
  onAdvance: () => void
  onRetreat: () => void
}) {
  const isSigned = sponsor.status === 'signed'
  const currentIdx = ALL_STAGES.indexOf(sponsor.status)
  const totalStages = ALL_STAGES.length

  const progressPct = isSigned ? 100 : Math.round((currentIdx / (totalStages - 1)) * 100)

  const barColor = isSigned
    ? 'bg-[#16DBAA]'
    : currentIdx >= 6
    ? 'bg-[#16DBAA]'
    : currentIdx >= 4
    ? 'bg-[#0070A2]'
    : 'bg-[#FFBB38]'

  const dotColor = isSigned || currentIdx >= 6
    ? 'bg-[#16DBAA] border-[#16DBAA]'
    : currentIdx >= 4
    ? 'bg-[#0070A2] border-[#0070A2]'
    : 'bg-[#FFBB38] border-[#FFBB38]'

  return (
    <div className={cn(
      'rounded-2xl border border-slate-100 bg-white p-4 transition-opacity',
      saving && 'opacity-60 pointer-events-none',
    )}>
      <div className="flex items-center gap-3 mb-3">
        <div className={`h-9 w-9 rounded-lg flex items-center justify-center text-xs font-bold flex-shrink-0 ${getFirmColor(sponsor.name)}`}>
          {getFirmInitials(sponsor.name)}
        </div>

        <div className="flex-1 min-w-0">
          <Link href={`/sponsors/${sponsor.id}`} className="font-semibold text-[#343C6A] hover:text-[#0070A2] transition-colors text-sm">
            {sponsor.name}
          </Link>
          <p className="text-xs text-[#718EBF]">{sponsor.category}</p>
        </div>

        <span className={cn(
          'text-xs font-medium px-2.5 py-1 rounded-full flex-shrink-0',
          STAGE_CONFIG[sponsor.status].badge,
          STAGE_CONFIG[sponsor.status].text,
        )}>
          {STAGE_LABELS[sponsor.status]}
        </span>

        <div className="flex items-center gap-1 flex-shrink-0">
          <button
            onClick={onRetreat}
            disabled={currentIdx === 0}
            title="Move back one stage"
            className="p-1.5 rounded-lg text-slate-300 hover:text-[#343C6A] hover:bg-[#F5F7FA] transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            onClick={onAdvance}
            disabled={isSigned}
            title="Move to next stage"
            className="p-1.5 rounded-lg bg-[#0070A2] text-white hover:bg-[#005a82] transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Progress bar */}
      <div className="relative">
        {/* Dot markers */}
        <div className="flex justify-between mb-1.5">
          {ALL_STAGES.map((_, i) => {
            const passed = currentIdx >= i
            const isCurrent = currentIdx === i
            return (
              <div key={i} className="flex justify-center" style={{ width: `${100 / totalStages}%` }}>
                <div className={cn(
                  'h-2 w-2 rounded-full border-2 transition-all duration-300',
                  passed ? dotColor : 'border-slate-200 bg-white',
                  isCurrent && 'scale-125',
                )} />
              </div>
            )
          })}
        </div>

        {/* Track */}
        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
          <div
            className={cn('h-full rounded-full transition-all duration-500', barColor)}
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Labels */}
        <div className="hidden lg:flex justify-between mt-1.5">
          {ALL_STAGES.map((stage, i) => (
            <div key={stage} className="text-center" style={{ width: `${100 / totalStages}%` }}>
              <span className={cn(
                'text-[10px] leading-tight',
                currentIdx === i ? 'text-[#343C6A] font-semibold' : 'text-slate-300'
              )}>
                {STAGE_LABELS[stage].split(' ').map((w, wi) => <span key={wi} className="block">{w}</span>)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
