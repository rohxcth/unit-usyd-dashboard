'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Plus, Search, ArrowRight, AlertCircle, Building2, CheckCircle2 } from 'lucide-react'
import { cn, getInitials } from '@/lib/utils'
import type { Profile } from '@/types'
import { format, isPast, parseISO } from 'date-fns'
import Link from 'next/link'

// ─── Shared types (imported by detail page) ──────────────────────────────────

export type SponsorStatus =
  | 'first_draft' | 'review_draft' | 'find_contact' | 'send_out'
  | 'sent_awaiting' | 'reviewing' | 'in_discussion' | 'signed' | 'declined'

export type SponsorTask = {
  id: string
  sponsor_id: string
  title: string
  notes: string | null
  assigned_to: string | null
  assignee?: { id: string; full_name: string; avatar_url: string | null } | null
  due_date: string | null
  status: 'not_started' | 'completed'
  created_at: string
  updated_at: string
}

export type Sponsor = {
  id: string; name: string; status: SponsorStatus; category: string
  owner_id: string | null; owner?: { id: string; full_name: string; avatar_url: string | null } | null
  contact_name: string | null; contact_notes: string | null
  follow_up_date: string | null; notes: string | null
  created_at: string; updated_at: string
  sponsor_tasks?: { id: string; status: string; due_date: string | null }[]
}

// ─── Stage config ─────────────────────────────────────────────────────────────

export const STAGE_CONFIG: Record<SponsorStatus, { label: string; badge: string; text: string }> = {
  first_draft:   { label: '1 · First draft',      badge: 'bg-slate-100',  text: 'text-slate-500'  },
  review_draft:  { label: '2 · Review draft',     badge: 'bg-[#FFF5D9]', text: 'text-[#FFBB38]' },
  find_contact:  { label: '3 · Find contact',     badge: 'bg-orange-50', text: 'text-orange-500' },
  send_out:      { label: '4 · Send out',          badge: 'bg-[#E8EDFF]', text: 'text-[#1814F3]' },
  sent_awaiting: { label: 'Sent, awaiting reply', badge: 'bg-purple-50', text: 'text-purple-600' },
  reviewing:     { label: 'Reviewing',             badge: 'bg-[#FFF5D9]', text: 'text-[#FFBB38]' },
  in_discussion: { label: 'In discussion',         badge: 'bg-[#DCF5F1]', text: 'text-[#16DBAA]' },
  signed:        { label: 'Signed',                badge: 'bg-[#DCF5F1]', text: 'text-[#16DBAA]' },
  declined:      { label: 'Declined',              badge: 'bg-[#FFE0EB]', text: 'text-[#FF4B4A]' },
}

export const PIPELINE_STAGES: SponsorStatus[] = [
  'first_draft', 'review_draft', 'find_contact', 'send_out',
  'sent_awaiting', 'reviewing', 'in_discussion',
]

export const CATEGORIES = ['USYD', 'National', 'Existing']

// ─── Helpers ─────────────────────────────────────────────────────────────────

const FIRM_COLORS = [
  'bg-[#E8EDFF] text-[#1814F3]',
  'bg-[#FFF5D9] text-[#FFBB38]',
  'bg-[#DCF5F1] text-[#16DBAA]',
  'bg-[#FFE0EB] text-[#FF4B4A]',
  'bg-orange-50 text-orange-500',
  'bg-purple-50 text-purple-600',
]

export function getFirmColor(name: string) {
  const code = name.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0)
  return FIRM_COLORS[code % FIRM_COLORS.length]
}

export function getFirmInitials(name: string) {
  const words = name.trim().split(/\s+/)
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase()
  return name.slice(0, 2).toUpperCase()
}

export function isOverdue(sponsor: Sponsor) {
  if (!sponsor.follow_up_date) return false
  if (sponsor.status === 'signed' || sponsor.status === 'declined') return false
  return isPast(parseISO(sponsor.follow_up_date))
}

export function getPipelineProgress(status: SponsorStatus): number {
  if (status === 'signed') return 100
  if (status === 'declined') return 0
  const idx = PIPELINE_STAGES.indexOf(status)
  if (idx === -1) return 0
  return Math.round(((idx + 1) / PIPELINE_STAGES.length) * 100)
}

// ─── Component ───────────────────────────────────────────────────────────────

type StatusFilter = 'all' | 'outreach' | 'signed' | 'declined'

export function SponsorsClient({ initialSponsors, members, currentProfile }: {
  initialSponsors: Sponsor[]
  members: Profile[]
  currentProfile: Profile
}) {
  const router = useRouter()
  const [sponsors, setSponsors] = useState<Sponsor[]>(initialSponsors)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [showAdd, setShowAdd] = useState(false)
  const [saving, setSaving] = useState(false)
  const [addForm, setAddForm] = useState({
    name: '', category: 'USYD', status: 'first_draft' as SponsorStatus,
    owner_id: '', contact_name: '', follow_up_date: '',
  })

  const filtered = sponsors.filter((s) => {
    if (search && !s.name.toLowerCase().includes(search.toLowerCase())) return false
    if (categoryFilter !== 'all' && s.category !== categoryFilter) return false
    if (statusFilter === 'outreach' && (s.status === 'signed' || s.status === 'declined')) return false
    if (statusFilter === 'signed' && s.status !== 'signed') return false
    if (statusFilter === 'declined' && s.status !== 'declined') return false
    return true
  })

  const overdueCount = sponsors.filter(isOverdue).length
  const inPlay = sponsors.filter((s) => s.status !== 'signed' && s.status !== 'declined').length

  async function addSponsor(e: React.FormEvent) {
    e.preventDefault()
    if (!addForm.name) return
    setSaving(true)
    const res = await fetch('/api/sponsors', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: addForm.name, category: addForm.category, status: addForm.status,
        owner_id: addForm.owner_id || null,
        contact_name: addForm.contact_name || null,
        follow_up_date: addForm.follow_up_date || null,
      }),
    })
    if (res.ok) {
      const { sponsor } = await res.json()
      setSponsors((prev) => [sponsor as Sponsor, ...prev])
      setAddForm({ name: '', category: 'USYD', status: 'first_draft', owner_id: '', contact_name: '', follow_up_date: '' })
      setShowAdd(false)
      router.refresh()
    }
    setSaving(false)
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#343C6A]">Sponsors</h1>
          <p className="text-sm text-[#718EBF] mt-0.5">{sponsors.length} firms tracked</p>
        </div>
        <Button onClick={() => setShowAdd(true)} className="gap-2">
          <Plus className="h-4 w-4" /> Add firm
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Total', value: sponsors.length, color: 'text-[#343C6A]' },
          { label: 'In play', value: inPlay, color: 'text-[#1814F3]' },
          { label: 'Signed', value: sponsors.filter((s) => s.status === 'signed').length, color: 'text-[#16DBAA]' },
          { label: 'Overdue follow-up', value: overdueCount, color: overdueCount > 0 ? 'text-[#FF4B4A]' : 'text-[#343C6A]' },
        ].map(({ label, value, color }) => (
          <Card key={label} className="p-4">
            <p className="text-xs text-[#718EBF] mb-1">{label}</p>
            <p className={`text-2xl font-bold ${color}`}>{value}</p>
          </Card>
        ))}
      </div>

      {/* Filters */}
      <div className="space-y-3">
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input placeholder="Search firms..." className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="flex flex-wrap gap-4">
          {/* Status filter */}
          <div className="flex items-center gap-1.5">
            {(['all', 'outreach', 'signed', 'declined'] as StatusFilter[]).map((f) => (
              <button
                key={f}
                onClick={() => setStatusFilter(f)}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-sm font-medium transition-colors capitalize',
                  statusFilter === f
                    ? 'bg-[#1814F3] text-white'
                    : 'bg-[#F5F7FA] text-[#718EBF] hover:bg-[#E8EDFF] hover:text-[#1814F3]'
                )}
              >
                {f === 'all' ? 'All' : f === 'outreach' ? 'Outreach' : f.charAt(0).toUpperCase() + f.slice(1)}
              </button>
            ))}
          </div>
          {/* Category filter */}
          <div className="flex items-center gap-1.5">
            {['all', ...CATEGORIES].map((cat) => (
              <button
                key={cat}
                onClick={() => setCategoryFilter(cat)}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-sm font-medium transition-colors',
                  categoryFilter === cat
                    ? 'bg-[#343C6A] text-white'
                    : 'bg-[#F5F7FA] text-[#718EBF] hover:bg-slate-200 hover:text-[#343C6A]'
                )}
              >
                {cat === 'all' ? 'All categories' : cat}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Sponsor list */}
      {filtered.length > 0 ? (
        <div className="space-y-3">
          {filtered.map((s) => <SponsorCard key={s.id} sponsor={s} />)}
        </div>
      ) : (
        <div className="text-center py-16 text-[#718EBF]">
          <Building2 className="h-10 w-10 mx-auto mb-3 text-slate-200" />
          <p className="font-medium">No sponsors match this filter</p>
        </div>
      )}

      {/* Add dialog */}
      <Dialog open={showAdd} onOpenChange={setShowAdd}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Add firm</DialogTitle></DialogHeader>
          <form onSubmit={addSponsor} className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Firm name *</label>
              <Input placeholder="e.g. Deloitte" value={addForm.name} onChange={(e) => setAddForm((p) => ({ ...p, name: e.target.value }))} required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Category</label>
                <Select value={addForm.category} onValueChange={(v) => setAddForm((p) => ({ ...p, category: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Stage</label>
                <Select value={addForm.status} onValueChange={(v) => setAddForm((p) => ({ ...p, status: v as SponsorStatus }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(STAGE_CONFIG).map(([v, c]) => <SelectItem key={v} value={v}>{c.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Owner</label>
              <Select value={addForm.owner_id} onValueChange={(v) => setAddForm((p) => ({ ...p, owner_id: v }))}>
                <SelectTrigger><SelectValue placeholder="Assign owner..." /></SelectTrigger>
                <SelectContent>
                  {members.map((m) => <SelectItem key={m.id} value={m.id}>{m.full_name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Contact name</label>
                <Input placeholder="Jane Smith" value={addForm.contact_name} onChange={(e) => setAddForm((p) => ({ ...p, contact_name: e.target.value }))} />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Follow-up date</label>
                <Input type="date" value={addForm.follow_up_date} onChange={(e) => setAddForm((p) => ({ ...p, follow_up_date: e.target.value }))} />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowAdd(false)}>Cancel</Button>
              <Button type="submit" disabled={saving || !addForm.name}>{saving ? 'Adding...' : 'Add firm'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}

// ─── Sponsor card ─────────────────────────────────────────────────────────────

function SponsorCard({ sponsor }: { sponsor: Sponsor }) {
  const cfg = STAGE_CONFIG[sponsor.status]
  const overdue = isOverdue(sponsor)
  const progress = getPipelineProgress(sponsor.status)
  const inPipeline = sponsor.status !== 'signed' && sponsor.status !== 'declined'
  const pipelineIdx = PIPELINE_STAGES.indexOf(sponsor.status)

  const totalTasks = sponsor.sponsor_tasks?.length ?? 0
  const doneTasks = sponsor.sponsor_tasks?.filter((t) => t.status === 'completed').length ?? 0
  const overdueTaskCount = sponsor.sponsor_tasks?.filter(
    (t) => t.status !== 'completed' && t.due_date && isPast(parseISO(t.due_date))
  ).length ?? 0

  return (
    <Link href={`/sponsors/${sponsor.id}`}>
      <Card className="hover:shadow-md transition-all cursor-pointer group">
        <CardContent className="p-4">
          <div className="flex items-start gap-4">
            {/* Initials */}
            <div className={`h-10 w-10 rounded-xl flex items-center justify-center text-sm font-bold flex-shrink-0 ${getFirmColor(sponsor.name)}`}>
              {getFirmInitials(sponsor.name)}
            </div>

            {/* Content */}
            <div className="flex-1 min-w-0">
              {/* Name + badges */}
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                <span className="font-semibold text-[#343C6A]">{sponsor.name}</span>
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium flex-shrink-0 ${cfg.badge} ${cfg.text}`}>{cfg.label}</span>
                {overdue && <AlertCircle className="h-3.5 w-3.5 text-[#FF4B4A] flex-shrink-0" />}
              </div>

              {/* Meta row */}
              <div className="flex items-center gap-3 text-xs text-[#718EBF] mb-2 flex-wrap">
                <span>{sponsor.category}</span>
                {sponsor.contact_name && <span>· {sponsor.contact_name}</span>}
                {sponsor.follow_up_date && (
                  <span className={overdue ? 'text-[#FF4B4A] font-medium' : ''}>
                    · Follow-up {format(parseISO(sponsor.follow_up_date), 'dd MMM')}
                    {overdue && ' (overdue)'}
                  </span>
                )}
              </div>

              {/* Pipeline progress bar */}
              {inPipeline && (
                <div className="mb-2">
                  <div className="flex items-center gap-2 mb-1">
                    <div className="flex-1 h-1.5 bg-[#F5F7FA] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#1814F3] rounded-full transition-all"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                    <span className="text-xs text-[#718EBF] flex-shrink-0">
                      Stage {pipelineIdx + 1}/7
                    </span>
                  </div>
                </div>
              )}

              {/* Task summary */}
              {totalTasks > 0 && (
                <div className="flex items-center gap-2 text-xs">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#16DBAA]" />
                  <span className="text-[#718EBF]">{doneTasks}/{totalTasks} tasks done</span>
                  {overdueTaskCount > 0 && (
                    <span className="text-[#FF4B4A] font-medium flex items-center gap-0.5">
                      <AlertCircle className="h-3 w-3" /> {overdueTaskCount} overdue
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Right side */}
            <div className="flex items-center gap-2 flex-shrink-0">
              {sponsor.owner && (
                <Avatar className="h-7 w-7">
                  <AvatarImage src={sponsor.owner.avatar_url ?? undefined} />
                  <AvatarFallback className="text-xs bg-[#E8EDFF] text-[#1814F3]">{getInitials(sponsor.owner.full_name)}</AvatarFallback>
                </Avatar>
              )}
              <ArrowRight className="h-4 w-4 text-slate-200 group-hover:text-[#1814F3] transition-colors" />
            </div>
          </div>
        </CardContent>
      </Card>
    </Link>
  )
}
