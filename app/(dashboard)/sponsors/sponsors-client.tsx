'use client'
import { useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Plus, ChevronDown, ChevronUp, AlertCircle, Search, Trash2 } from 'lucide-react'
import { cn, getInitials } from '@/lib/utils'
import type { Profile } from '@/types'
import { format, isPast, parseISO } from 'date-fns'

type SponsorStatus =
  | 'first_draft' | 'review_draft' | 'find_contact' | 'send_out'
  | 'sent_awaiting' | 'reviewing' | 'in_discussion' | 'signed' | 'declined'

type Sponsor = {
  id: string; name: string; status: SponsorStatus; category: string
  owner_id: string | null; owner?: { id: string; full_name: string; avatar_url: string | null } | null
  contact_name: string | null; contact_notes: string | null
  follow_up_date: string | null; notes: string | null
  created_at: string; updated_at: string
}

const STAGE_CONFIG: Record<SponsorStatus, { label: string; badge: string; text: string }> = {
  first_draft:   { label: '1 · First draft',      badge: 'bg-slate-100',  text: 'text-slate-500'   },
  review_draft:  { label: '2 · Review draft',     badge: 'bg-[#FFF5D9]', text: 'text-[#FFBB38]'  },
  find_contact:  { label: '3 · Find contact',     badge: 'bg-orange-50', text: 'text-orange-500'  },
  send_out:      { label: '4 · Send out',          badge: 'bg-[#E8EDFF]', text: 'text-[#1814F3]'  },
  sent_awaiting: { label: 'Sent, awaiting reply', badge: 'bg-purple-50', text: 'text-purple-600'  },
  reviewing:     { label: 'Reviewing',             badge: 'bg-[#FFF5D9]', text: 'text-[#FFBB38]'  },
  in_discussion: { label: 'In discussion',         badge: 'bg-[#DCF5F1]', text: 'text-[#16DBAA]'  },
  signed:        { label: 'Signed',                badge: 'bg-[#DCF5F1]', text: 'text-[#16DBAA]'  },
  declined:      { label: 'Declined',              badge: 'bg-[#FFE0EB]', text: 'text-[#FF4B4A]'  },
}

const STAGE_ORDER: SponsorStatus[] = [
  'in_discussion', 'reviewing', 'sent_awaiting', 'send_out',
  'find_contact', 'review_draft', 'first_draft', 'signed', 'declined',
]

const CATEGORIES = [
  { value: 'all', label: 'All' },
  { value: 'usyd', label: 'USYD' },
  { value: 'national', label: 'National' },
  { value: 'existing', label: 'Existing' },
]

function getFirmInitials(name: string) {
  const words = name.trim().split(/\s+/)
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase()
  return name.slice(0, 2).toUpperCase()
}

function getFirmColor(name: string) {
  const palette = [
    'bg-[#FFE0EB] text-[#FF4B4A]',
    'bg-[#FFF5D9] text-[#FFBB38]',
    'bg-[#E8EDFF] text-[#1814F3]',
    'bg-[#DCF5F1] text-[#16DBAA]',
    'bg-purple-100 text-purple-600',
    'bg-orange-100 text-orange-600',
  ]
  const code = (name.charCodeAt(0) || 0) + (name.charCodeAt(1) || 0)
  return palette[code % palette.length]
}

function isOverdue(s: Sponsor) {
  if (!s.follow_up_date || s.status === 'signed' || s.status === 'declined') return false
  return isPast(parseISO(s.follow_up_date))
}

const EMPTY_FORM = {
  name: '', status: 'first_draft' as SponsorStatus, owner_id: '',
  contact_name: '', contact_notes: '', follow_up_date: '', notes: '', category: 'usyd',
}

export function SponsorsClient({ initialSponsors, members }: {
  initialSponsors: Sponsor[]
  members: Profile[]
  currentProfile: Profile
}) {
  const router = useRouter()
  const [sponsors, setSponsors] = useState<Sponsor[]>(initialSponsors)
  const [filterCategory, setFilterCategory] = useState('all')
  const [search, setSearch] = useState('')
  const [collapsedStages, setCollapsedStages] = useState<Set<SponsorStatus>>(new Set(['signed', 'declined']))
  const [showAdd, setShowAdd] = useState(false)
  const [creating, setCreating] = useState(false)
  const [editingSponsor, setEditingSponsor] = useState<Sponsor | null>(null)
  const [editForm, setEditForm] = useState<Sponsor | null>(null)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({ ...EMPTY_FORM })

  const filtered = useMemo(() => sponsors.filter((s) => {
    if (filterCategory !== 'all' && s.category !== filterCategory) return false
    if (search) {
      const q = search.toLowerCase()
      return s.name.toLowerCase().includes(q) ||
        (s.contact_name ?? '').toLowerCase().includes(q) ||
        (s.notes ?? '').toLowerCase().includes(q)
    }
    return true
  }), [sponsors, filterCategory, search])

  const grouped = useMemo(() => {
    const g = Object.fromEntries(STAGE_ORDER.map((s) => [s, [] as Sponsor[]])) as Record<SponsorStatus, Sponsor[]>
    filtered.forEach((s) => { if (g[s.status]) g[s.status].push(s) })
    return g
  }, [filtered])

  const stats = useMemo(() => ({
    total: filtered.length,
    inPlay: filtered.filter((s) => ['sent_awaiting','reviewing','in_discussion','send_out','find_contact','review_draft'].includes(s.status)).length,
    signed: filtered.filter((s) => s.status === 'signed').length,
    overdue: filtered.filter(isOverdue).length,
  }), [filtered])

  async function createSponsor(e: React.FormEvent) {
    e.preventDefault()
    if (!form.name) return
    setCreating(true)
    const res = await fetch('/api/sponsors', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: form.name, status: form.status, category: form.category,
        owner_id: form.owner_id || null,
        contact_name: form.contact_name || null,
        contact_notes: form.contact_notes || null,
        follow_up_date: form.follow_up_date || null,
        notes: form.notes || null,
      }),
    })
    if (res.ok) {
      const { sponsor } = await res.json()
      setSponsors((prev) => [sponsor, ...prev])
      setForm({ ...EMPTY_FORM })
      setShowAdd(false)
      router.refresh()
    }
    setCreating(false)
  }

  function openEdit(s: Sponsor) {
    setEditingSponsor(s)
    setEditForm({ ...s })
  }

  async function saveEdit() {
    if (!editForm) return
    setSaving(true)
    const res = await fetch('/api/sponsors', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sponsorId: editForm.id,
        name: editForm.name, status: editForm.status, category: editForm.category,
        owner_id: editForm.owner_id || null,
        contact_name: editForm.contact_name || null,
        contact_notes: editForm.contact_notes || null,
        follow_up_date: editForm.follow_up_date || null,
        notes: editForm.notes || null,
      }),
    })
    if (res.ok) {
      const member = members.find((m) => m.id === editForm.owner_id)
      const owner = member ? { id: member.id, full_name: member.full_name ?? '', avatar_url: member.avatar_url } : null
      setSponsors((prev) => prev.map((s) => s.id === editForm.id ? { ...editForm, owner } : s))
      setEditingSponsor(null)
      setEditForm(null)
      router.refresh()
    }
    setSaving(false)
  }

  async function deleteSponsor() {
    if (!editForm) return
    const res = await fetch('/api/sponsors', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sponsorId: editForm.id }),
    })
    if (res.ok) {
      setSponsors((prev) => prev.filter((s) => s.id !== editForm.id))
      setEditingSponsor(null)
      setEditForm(null)
      router.refresh()
    }
  }

  const toggleStage = (stage: SponsorStatus) => {
    setCollapsedStages((prev) => {
      const next = new Set(prev)
      next.has(stage) ? next.delete(stage) : next.add(stage)
      return next
    })
  }

  const setEF = (patch: Partial<Sponsor>) => setEditForm((prev) => prev ? { ...prev, ...patch } : prev)

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#343C6A]">Sponsor Tracker</h1>
          <p className="text-sm text-[#718EBF] mt-0.5">{sponsors.length} firms tracked</p>
        </div>
        <Button onClick={() => setShowAdd(true)} className="gap-2 flex-shrink-0">
          <Plus className="h-4 w-4" /> Add firm
        </Button>
      </div>

      {/* Category tabs */}
      <div className="flex gap-1 p-1 bg-[#F5F7FA] rounded-xl w-fit flex-wrap">
        {CATEGORIES.map(({ value, label }) => {
          const count = value === 'all' ? sponsors.length : sponsors.filter((s) => s.category === value).length
          const active = filterCategory === value
          return (
            <button
              key={value}
              onClick={() => setFilterCategory(value)}
              className={cn(
                'px-3 py-1.5 rounded-lg text-sm font-medium transition-all',
                active ? 'bg-white text-[#343C6A] shadow-sm' : 'text-[#718EBF] hover:text-[#343C6A]'
              )}
            >
              {label} <span className={cn('text-xs ml-1', active ? 'text-[#718EBF]' : 'text-slate-300')}>{count}</span>
            </button>
          )
        })}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Total firms', value: stats.total, color: 'text-[#343C6A]' },
          { label: 'In play', value: stats.inPlay, color: 'text-[#1814F3]' },
          { label: 'Signed', value: stats.signed, color: 'text-[#16DBAA]' },
          { label: 'Overdue follow-ups', value: stats.overdue, color: stats.overdue > 0 ? 'text-[#FF4B4A]' : 'text-[#343C6A]' },
        ].map(({ label, value, color }) => (
          <div key={label} className="bg-white rounded-xl border border-slate-100 p-4">
            <div className={`text-2xl font-bold ${color}`}>{value}</div>
            <div className="text-xs text-[#718EBF] mt-0.5">{label}</div>
          </div>
        ))}
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        <Input placeholder="Search firms, contacts..." className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      {/* Pipeline */}
      <div className="space-y-3">
        {STAGE_ORDER.map((stage) => {
          const firms = grouped[stage]
          if (!firms.length) return null
          const cfg = STAGE_CONFIG[stage]
          const overdueCount = firms.filter(isOverdue).length
          const isCollapsed = collapsedStages.has(stage)

          return (
            <Card key={stage}>
              <button
                className="w-full flex items-center justify-between p-4 text-left"
                onClick={() => toggleStage(stage)}
              >
                <div className="flex items-center gap-3 flex-wrap">
                  <span className={`text-xs px-2.5 py-1 rounded-full font-semibold ${cfg.badge} ${cfg.text}`}>{cfg.label}</span>
                  <span className="text-sm font-semibold text-[#343C6A]">{firms.length}</span>
                  {overdueCount > 0 && (
                    <span className="text-xs text-[#FF4B4A] flex items-center gap-1 font-medium">
                      <AlertCircle className="h-3 w-3" />{overdueCount} overdue
                    </span>
                  )}
                </div>
                {isCollapsed ? <ChevronDown className="h-4 w-4 text-slate-400 flex-shrink-0" /> : <ChevronUp className="h-4 w-4 text-slate-400 flex-shrink-0" />}
              </button>

              {!isCollapsed && (
                <CardContent className="pt-0 px-0">
                  <div className="divide-y divide-slate-50">
                    {firms.map((sponsor) => {
                      const overdue = isOverdue(sponsor)
                      return (
                        <button
                          key={sponsor.id}
                          className="w-full text-left px-4 py-3 hover:bg-[#F5F7FA] transition-colors flex items-center gap-3"
                          onClick={() => openEdit(sponsor)}
                        >
                          <div className={`h-8 w-8 rounded-lg flex items-center justify-center text-xs font-bold flex-shrink-0 ${getFirmColor(sponsor.name)}`}>
                            {getFirmInitials(sponsor.name)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-semibold text-[#343C6A] truncate">{sponsor.name}</div>
                            {sponsor.contact_name && (
                              <div className="text-xs text-[#718EBF] truncate">
                                {sponsor.contact_name}
                                {sponsor.contact_notes && <span className="text-slate-400"> · {sponsor.contact_notes}</span>}
                              </div>
                            )}
                          </div>
                          {sponsor.owner && (
                            <Avatar className="h-6 w-6 flex-shrink-0">
                              <AvatarImage src={sponsor.owner.avatar_url ?? undefined} />
                              <AvatarFallback className="text-xs bg-[#E8EDFF] text-[#1814F3]">
                                {getInitials(sponsor.owner.full_name)}
                              </AvatarFallback>
                            </Avatar>
                          )}
                          {sponsor.follow_up_date && (
                            <span className={cn('text-xs flex-shrink-0 font-medium hidden sm:block', overdue ? 'text-[#FF4B4A]' : 'text-[#718EBF]')}>
                              {overdue ? 'overdue ' : 'follow up '}{format(parseISO(sponsor.follow_up_date), 'd MMM')}
                            </span>
                          )}
                          {overdue && (
                            <span className="sm:hidden h-2 w-2 rounded-full bg-[#FF4B4A] flex-shrink-0" />
                          )}
                        </button>
                      )
                    })}
                  </div>
                </CardContent>
              )}
            </Card>
          )
        })}

        {filtered.length === 0 && (
          <div className="text-center py-16 text-[#718EBF]">
            <p className="font-medium">No firms found</p>
            <p className="text-sm mt-1">Add your first firm to get started</p>
          </div>
        )}
      </div>

      {/* Add sponsor dialog */}
      <Dialog open={showAdd} onOpenChange={setShowAdd}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Add firm</DialogTitle></DialogHeader>
          <form onSubmit={createSponsor} className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Firm name *</label>
              <Input placeholder="e.g. Bain Capital" value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Category</label>
                <Select value={form.category} onValueChange={(v) => setForm((p) => ({ ...p, category: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="usyd">USYD</SelectItem>
                    <SelectItem value="national">National</SelectItem>
                    <SelectItem value="existing">Existing</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Stage</label>
                <Select value={form.status} onValueChange={(v) => setForm((p) => ({ ...p, status: v as SponsorStatus }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {STAGE_ORDER.map((s) => <SelectItem key={s} value={s}>{STAGE_CONFIG[s].label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Owner</label>
              <Select value={form.owner_id} onValueChange={(v) => setForm((p) => ({ ...p, owner_id: v }))}>
                <SelectTrigger><SelectValue placeholder="Assign owner..." /></SelectTrigger>
                <SelectContent>
                  {members.map((m) => <SelectItem key={m.id} value={m.id}>{m.full_name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Contact name</label>
              <Input placeholder="e.g. Jane Smith" value={form.contact_name} onChange={(e) => setForm((p) => ({ ...p, contact_name: e.target.value }))} />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Contact notes</label>
              <Input placeholder="e.g. UNIT USYD alum, EA to MD" value={form.contact_notes} onChange={(e) => setForm((p) => ({ ...p, contact_notes: e.target.value }))} />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Follow-up date</label>
              <Input type="date" value={form.follow_up_date} onChange={(e) => setForm((p) => ({ ...p, follow_up_date: e.target.value }))} />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Notes</label>
              <Textarea placeholder="Any relevant notes..." value={form.notes} onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))} rows={2} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowAdd(false)}>Cancel</Button>
              <Button type="submit" disabled={creating || !form.name}>{creating ? 'Adding...' : 'Add firm'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit sponsor dialog */}
      <Dialog open={!!editingSponsor} onOpenChange={(open) => { if (!open) { setEditingSponsor(null); setEditForm(null) } }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <div className="flex items-center gap-3">
              {editForm && (
                <div className={`h-9 w-9 rounded-lg flex items-center justify-center text-sm font-bold flex-shrink-0 ${getFirmColor(editForm.name)}`}>
                  {getFirmInitials(editForm.name)}
                </div>
              )}
              <DialogTitle>{editForm?.name}</DialogTitle>
            </div>
          </DialogHeader>
          {editForm && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Stage</label>
                  <Select value={editForm.status} onValueChange={(v) => setEF({ status: v as SponsorStatus })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {STAGE_ORDER.map((s) => <SelectItem key={s} value={s}>{STAGE_CONFIG[s].label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Category</label>
                  <Select value={editForm.category} onValueChange={(v) => setEF({ category: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="usyd">USYD</SelectItem>
                      <SelectItem value="national">National</SelectItem>
                      <SelectItem value="existing">Existing</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Owner</label>
                <Select value={editForm.owner_id ?? ''} onValueChange={(v) => setEF({ owner_id: v || null })}>
                  <SelectTrigger><SelectValue placeholder="Assign owner..." /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">Unassigned</SelectItem>
                    {members.map((m) => <SelectItem key={m.id} value={m.id}>{m.full_name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Firm name</label>
                <Input value={editForm.name} onChange={(e) => setEF({ name: e.target.value })} />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Contact name</label>
                <Input placeholder="e.g. Jane Smith" value={editForm.contact_name ?? ''} onChange={(e) => setEF({ contact_name: e.target.value || null })} />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Contact notes</label>
                <Input placeholder="e.g. UNIT USYD alum, EA to MD" value={editForm.contact_notes ?? ''} onChange={(e) => setEF({ contact_notes: e.target.value || null })} />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Follow-up date</label>
                <Input type="date" value={editForm.follow_up_date ?? ''} onChange={(e) => setEF({ follow_up_date: e.target.value || null })} />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Notes</label>
                <Textarea placeholder="Any relevant notes..." value={editForm.notes ?? ''} onChange={(e) => setEF({ notes: e.target.value || null })} rows={2} />
              </div>
              <DialogFooter className="flex-col sm:flex-row gap-2">
                <Button variant="ghost" size="sm" className="text-red-500 hover:text-red-600 hover:bg-red-50 mr-auto" onClick={deleteSponsor}>
                  <Trash2 className="h-4 w-4 mr-1" /> Delete
                </Button>
                <Button variant="outline" onClick={() => { setEditingSponsor(null); setEditForm(null) }}>Cancel</Button>
                <Button onClick={saveEdit} disabled={saving || !editForm.name}>{saving ? 'Saving...' : 'Save'}</Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
