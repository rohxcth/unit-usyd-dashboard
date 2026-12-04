'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, ChevronRight, ChevronLeft, Check, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import {
  type Sponsor, type SponsorStatus,
  STAGE_CONFIG, PIPELINE_STAGES, CATEGORIES,
  getFirmColor, getFirmInitials,
} from '../sponsors-client'

// All ordered stages including terminal ones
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
  signed:        'Signed',
  declined:      'Declined',
}

type TrackerSponsor = Pick<Sponsor, 'id' | 'name' | 'status' | 'category' | 'owner'>

export function TrackerClient({ initialSponsors }: { initialSponsors: TrackerSponsor[] }) {
  const router = useRouter()
  const [sponsors, setSponsors] = useState<TrackerSponsor[]>(initialSponsors)
  const [saving, setSaving] = useState<string | null>(null)
  const [categoryFilter, setCategoryFilter] = useState('all')

  const filtered = categoryFilter === 'all'
    ? sponsors
    : sponsors.filter((s) => s.category === categoryFilter)

  // Split into active pipeline and declined
  const active = filtered.filter((s) => s.status !== 'declined')
  const declined = filtered.filter((s) => s.status === 'declined')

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
          <h1 className="text-2xl font-bold text-[#343C6A]">Progress Tracker</h1>
          <p className="text-sm text-[#718EBF] mt-0.5">{sponsors.length} firms · track pipeline stage</p>
        </div>
        {/* Category filter */}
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

      {/* Pipeline stage legend */}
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

      {/* Active firms */}
      {active.length > 0 ? (
        <div className="space-y-2">
          {active.map((sponsor) => (
            <FirmRow
              key={sponsor.id}
              sponsor={sponsor}
              saving={saving === sponsor.id}
              onAdvance={() => advance(sponsor)}
              onRetreat={() => retreat(sponsor)}
              onDecline={() => updateStatus(sponsor.id, 'declined')}
              onUndecline={() => updateStatus(sponsor.id, 'in_discussion')}
            />
          ))}
        </div>
      ) : (
        <div className="text-center py-12 text-[#718EBF]">No firms in this category</div>
      )}

      {/* Declined */}
      {declined.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Declined ({declined.length})</p>
          {declined.map((sponsor) => (
            <FirmRow
              key={sponsor.id}
              sponsor={sponsor}
              saving={saving === sponsor.id}
              onAdvance={() => advance(sponsor)}
              onRetreat={() => retreat(sponsor)}
              onDecline={() => updateStatus(sponsor.id, 'declined')}
              onUndecline={() => updateStatus(sponsor.id, 'in_discussion')}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function FirmRow({ sponsor, saving, onAdvance, onRetreat, onDecline, onUndecline }: {
  sponsor: TrackerSponsor
  saving: boolean
  onAdvance: () => void
  onRetreat: () => void
  onDecline: () => void
  onUndecline: () => void
}) {
  const isDeclined = sponsor.status === 'declined'
  const isSigned = sponsor.status === 'signed'
  const currentIdx = ALL_STAGES.indexOf(sponsor.status)
  const totalStages = ALL_STAGES.length

  // Progress: fraction of stages completed
  const progressPct = isSigned ? 100 : isDeclined ? 0 : Math.round(((currentIdx) / (totalStages - 1)) * 100)

  // Colour for the bar fill
  const barColor = isDeclined
    ? 'bg-[#FFE0EB]'
    : isSigned
    ? 'bg-[#16DBAA]'
    : currentIdx >= 6
    ? 'bg-[#16DBAA]'
    : currentIdx >= 4
    ? 'bg-[#1814F3]'
    : 'bg-[#FFBB38]'

  return (
    <div className={cn(
      'rounded-2xl border border-slate-100 bg-white p-4 transition-opacity',
      saving && 'opacity-60 pointer-events-none',
      isDeclined && 'opacity-60'
    )}>
      <div className="flex items-center gap-3 mb-3">
        {/* Initials */}
        <div className={`h-9 w-9 rounded-lg flex items-center justify-center text-xs font-bold flex-shrink-0 ${getFirmColor(sponsor.name)}`}>
          {getFirmInitials(sponsor.name)}
        </div>

        {/* Name + category */}
        <div className="flex-1 min-w-0">
          <Link href={`/sponsors/${sponsor.id}`} className="font-semibold text-[#343C6A] hover:text-[#1814F3] transition-colors text-sm">
            {sponsor.name}
          </Link>
          <p className="text-xs text-[#718EBF]">{sponsor.category}</p>
        </div>

        {/* Stage label */}
        <span className={cn(
          'text-xs font-medium px-2.5 py-1 rounded-full flex-shrink-0',
          STAGE_CONFIG[sponsor.status].badge,
          STAGE_CONFIG[sponsor.status].text,
        )}>
          {STAGE_LABELS[sponsor.status]}
        </span>

        {/* Controls */}
        <div className="flex items-center gap-1 flex-shrink-0">
          {isDeclined ? (
            <button
              onClick={onUndecline}
              title="Restore to In Discussion"
              className="text-xs text-[#718EBF] hover:text-[#343C6A] border border-slate-200 px-2 py-1 rounded-lg transition-colors"
            >
              Restore
            </button>
          ) : (
            <>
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
                className="p-1.5 rounded-lg bg-[#1814F3] text-white hover:bg-[#1512CC] transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              {!isSigned && (
                <button
                  onClick={onDecline}
                  title="Mark as declined"
                  className="p-1.5 rounded-lg text-slate-300 hover:text-[#FF4B4A] hover:bg-[#FFF5F5] transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Progress bar with stage markers */}
      <div className="relative">
        {/* Stage tick marks */}
        <div className="flex justify-between mb-1.5 px-0">
          {ALL_STAGES.map((stage, i) => {
            const passed = currentIdx >= i && !isDeclined
            const isCurrent = currentIdx === i && !isDeclined
            return (
              <div key={stage} className="flex flex-col items-center" style={{ width: `${100 / totalStages}%` }}>
                <div className={cn(
                  'h-2 w-2 rounded-full border-2 transition-all',
                  passed ? `border-current ${barColor.replace('bg-', 'bg-')}` : 'border-slate-200 bg-white',
                  isCurrent && 'scale-125',
                  passed && !isCurrent ? (isSigned ? 'bg-[#16DBAA] border-[#16DBAA]' : currentIdx >= 6 ? 'bg-[#16DBAA] border-[#16DBAA]' : currentIdx >= 4 ? 'bg-[#1814F3] border-[#1814F3]' : 'bg-[#FFBB38] border-[#FFBB38]') : '',
                  isCurrent ? (isSigned ? 'bg-[#16DBAA] border-[#16DBAA]' : currentIdx >= 6 ? 'bg-[#16DBAA] border-[#16DBAA]' : currentIdx >= 4 ? 'bg-[#1814F3] border-[#1814F3]' : 'bg-[#FFBB38] border-[#FFBB38]') : '',
                )} />
              </div>
            )
          })}
        </div>

        {/* Bar track */}
        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
          <div
            className={cn('h-full rounded-full transition-all duration-500', barColor)}
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Stage labels below bar — only on larger screens */}
        <div className="hidden lg:flex justify-between mt-1.5 px-0">
          {ALL_STAGES.map((stage, i) => (
            <div key={stage} className="text-center" style={{ width: `${100 / totalStages}%` }}>
              <span className={cn(
                'text-[10px] leading-tight',
                currentIdx === i && !isDeclined ? 'text-[#343C6A] font-semibold' : 'text-slate-300'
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
