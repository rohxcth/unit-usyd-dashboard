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
import {
  Plus, Search, ArrowRight, AlertCircle, Building2,
  CheckCircle2, Circle, Trash2, Clock, ChevronDown, ChevronUp,
} from 'lucide-react'
import { cn, getInitials } from '@/lib/utils'
import type { Profile } from '@/types'
import { format, isPast, parseISO } from 'date-fns'
import Link from 'next/link'

// ─── Shared types ─────────────────────────────────────────────────────────────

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
  sponsor_tasks?: SponsorTask[]
}

// ─── Config ───────────────────────────────────────────────────────────────────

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

export const CATEGORIES = ['USYD', 'National', 'Not-Signed']

// ─── Helpers ─────────────────────────────────────────────────────────────────

const FIRM_COLORS = [
  'bg-[#E8EDFF] text-[#1814F3]', 'bg-[#FFF5D9] text-[#FFBB38]',
  'bg-[#DCF5F1] text-[#16DBAA]', 'bg-[#FFE0EB] text-[#FF4B4A]',
  'bg-orange-50 text-orange-500', 'bg-purple-50 text-purple-600',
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
  return idx === -1 ? 0 : Math.round(((idx + 1) / PIPELINE_STAGES.length) * 100)
}

// ─── Main component ───────────────────────────────────────────────────────────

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

  // Add firm
  const [showAddFirm, setShowAddFirm] = useState(false)
  const [addingFirm, setAddingFirm] = useState(false)
  const [addFirmForm, setAddFirmForm] = useState({ name: '', category: 'USYD', owner_id: '', contact_name: '' })

  // Add task
  const [showAddTask, setShowAddTask] = useState(false)
  const [addingTask, setAddingTask] = useState(false)
  const [addTaskForm, setAddTaskForm] = useState({ sponsor_id: '', title: '', notes: '', assigned_to: '', due_date: '' })

  const filtered = useMemo(() => sponsors.filter((s) => {
    if (search && !s.name.toLowerCase().includes(search.toLowerCase())) return false
    if (categoryFilter !== 'all' && s.category !== categoryFilter) return false
    if (statusFilter === 'outreach' && (s.status === 'signed' || s.status === 'declined')) return false
    if (statusFilter === 'signed' && s.status !== 'signed') return false
    if (statusFilter === 'declined' && s.status !== 'declined') return false
    return true
  }), [sponsors, search, statusFilter, categoryFilter])

  const inPlay = sponsors.filter((s) => s.status !== 'signed' && s.status !== 'declined').length
  const signedCount = sponsors.filter((s) => s.status === 'signed').length
  const totalOutstanding = sponsors.reduce((acc, s) => acc + (s.sponsor_tasks?.filter((t) => t.status !== 'completed').length ?? 0), 0)
  const totalOverdueTasks = sponsors.reduce((acc, s) =>
    acc + (s.sponsor_tasks?.filter((t) => t.status !== 'completed' && t.due_date && isPast(parseISO(t.due_date))).length ?? 0), 0)

  function updateSponsorTasks(sponsorId: string, updater: (tasks: SponsorTask[]) => SponsorTask[]) {
    setSponsors((prev) => prev.map((s) =>
      s.id === sponsorId ? { ...s, sponsor_tasks: updater(s.sponsor_tasks ?? []) } : s
    ))
  }

  async function addFirm(e: React.FormEvent) {
    e.preventDefault()
    if (!addFirmForm.name) return
    setAddingFirm(true)
    const res = await fetch('/api/sponsors', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: addFirmForm.name,
        category: addFirmForm.category,
        status: 'first_draft',
        owner_id: addFirmForm.owner_id || null,
        contact_name: addFirmForm.contact_name || null,
      }),
    })
    if (res.ok) {
      const { sponsor } = await res.json()
      setSponsors((prev) => [{ ...sponsor, sponsor_tasks: [] } as Sponsor, ...prev])
      setAddFirmForm({ name: '', category: 'USYD', owner_id: '', contact_name: '' })
      setShowAddFirm(false)
      router.refresh()
    }
    setAddingFirm(false)
  }

  async function deleteFirm(sponsorId: string) {
    const res = await fetch('/api/sponsors', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sponsorId }),
    })
    if (res.ok) {
      setSponsors((prev) => prev.filter((s) => s.id !== sponsorId))
      router.refresh()
    }
  }

  async function addTask(e: React.FormEvent) {
    e.preventDefault()
    if (!addTaskForm.title || !addTaskForm.sponsor_id) return
    setAddingTask(true)
    const res = await fetch('/api/sponsor-tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sponsor_id: addTaskForm.sponsor_id,
        title: addTaskForm.title,
        notes: addTaskForm.notes || null,
        assigned_to: addTaskForm.assigned_to || null,
        due_date: addTaskForm.due_date || null,
        status: 'not_started',
      }),
    })
    if (res.ok) {
      const { task } = await res.json()
      // strip the assignee join (not in list query) but keep the task
      const { assignee: _a, ...taskData } = task as SponsorTask & { assignee?: unknown }
      updateSponsorTasks(addTaskForm.sponsor_id, (tasks) => [...tasks, taskData as SponsorTask])
      setAddTaskForm({ sponsor_id: addTaskForm.sponsor_id, title: '', notes: '', assigned_to: '', due_date: '' })
      setShowAddTask(false)
      router.refresh()
    }
    setAddingTask(false)
  }

  async function toggleTask(sponsorId: string, task: SponsorTask) {
    const newStatus = task.status === 'completed' ? 'not_started' : 'completed'
    const res = await fetch('/api/sponsor-tasks', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ taskId: task.id, status: newStatus }),
    })
    if (res.ok) {
      updateSponsorTasks(sponsorId, (tasks) => tasks.map((t) => t.id === task.id ? { ...t, status: newStatus } : t))
    }
  }

  async function deleteTask(sponsorId: string, taskId: string) {
    const res = await fetch('/api/sponsor-tasks', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ taskId }),
    })
    if (res.ok) {
      updateSponsorTasks(sponsorId, (tasks) => tasks.filter((t) => t.id !== taskId))
    }
  }

  function openAddTaskForFirm(sponsorId: string) {
    setAddTaskForm({ sponsor_id: sponsorId, title: '', notes: '', assigned_to: '', due_date: '' })
    setShowAddTask(true)
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-[#343C6A]">Sponsors</h1>
          <p className="text-sm text-[#718EBF] mt-0.5">{sponsors.length} firms · {totalOutstanding} tasks outstanding</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => setShowAddTask(true)} className="gap-2">
            <Plus className="h-4 w-4" /> Add task
          </Button>
          <Button onClick={() => setShowAddFirm(true)} className="gap-2">
            <Plus className="h-4 w-4" /> Add firm
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Total firms', value: sponsors.length, color: 'text-[#343C6A]' },
          { label: 'In outreach', value: inPlay, color: 'text-[#1814F3]' },
          { label: 'Signed', value: signedCount, color: 'text-[#16DBAA]' },
          { label: 'Overdue tasks', value: totalOverdueTasks, color: totalOverdueTasks > 0 ? 'text-[#FF4B4A]' : 'text-[#343C6A]' },
        ].map(({ label, value, color }) => (
          <Card key={label} className="p-4">
            <p className="text-xs text-[#718EBF] mb-1">{label}</p>
            <p className={`text-2xl font-bold ${color}`}>{value}</p>
          </Card>
        ))}
      </div>

      {/* Filters */}
      <div className="space-y-2">
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input placeholder="Search firms..." className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="flex flex-wrap gap-3">
          <div className="flex items-center gap-1">
            {(['all', 'outreach', 'signed', 'declined'] as StatusFilter[]).map((f) => (
              <button key={f} onClick={() => setStatusFilter(f)}
                className={cn('px-3 py-1.5 rounded-lg text-sm font-medium transition-colors',
                  statusFilter === f ? 'bg-[#1814F3] text-white' : 'bg-[#F5F7FA] text-[#718EBF] hover:bg-[#E8EDFF] hover:text-[#1814F3]'
                )}
              >
                {f === 'all' ? 'All' : f.charAt(0).toUpperCase() + f.slice(1)}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1">
            {['all', ...CATEGORIES].map((cat) => (
              <button key={cat} onClick={() => setCategoryFilter(cat)}
                className={cn('px-3 py-1.5 rounded-lg text-sm font-medium transition-colors',
                  categoryFilter === cat ? 'bg-[#343C6A] text-white' : 'bg-[#F5F7FA] text-[#718EBF] hover:bg-slate-200 hover:text-[#343C6A]'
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
          {filtered.map((s) => (
            <SponsorSection
              key={s.id}
              sponsor={s}
              members={members}
              onToggleTask={toggleTask}
              onDeleteTask={deleteTask}
              onAddTask={openAddTaskForFirm}
              onDeleteFirm={deleteFirm}
            />
          ))}
        </div>
      ) : (
        <div className="text-center py-16 text-[#718EBF]">
          <Building2 className="h-10 w-10 mx-auto mb-3 text-slate-200" />
          <p className="font-medium">No sponsors match this filter</p>
        </div>
      )}

      {/* ── Add firm dialog ── */}
      <Dialog open={showAddFirm} onOpenChange={setShowAddFirm}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Add firm</DialogTitle></DialogHeader>
          <form onSubmit={addFirm} className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Firm name *</label>
              <Input placeholder="e.g. Deloitte" value={addFirmForm.name} onChange={(e) => setAddFirmForm((p) => ({ ...p, name: e.target.value }))} required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Category</label>
                <Select value={addFirmForm.category} onValueChange={(v) => setAddFirmForm((p) => ({ ...p, category: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Owner</label>
                <Select value={addFirmForm.owner_id} onValueChange={(v) => setAddFirmForm((p) => ({ ...p, owner_id: v }))}>
                  <SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger>
                  <SelectContent>{members.map((m) => <SelectItem key={m.id} value={m.id}>{m.full_name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Contact name</label>
              <Input placeholder="e.g. Jane Smith" value={addFirmForm.contact_name} onChange={(e) => setAddFirmForm((p) => ({ ...p, contact_name: e.target.value }))} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowAddFirm(false)}>Cancel</Button>
              <Button type="submit" disabled={addingFirm || !addFirmForm.name}>{addingFirm ? 'Adding...' : 'Add firm'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ── Add task dialog ── */}
      <Dialog open={showAddTask} onOpenChange={setShowAddTask}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Add task</DialogTitle></DialogHeader>
          <form onSubmit={addTask} className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Firm *</label>
              <Select value={addTaskForm.sponsor_id} onValueChange={(v) => setAddTaskForm((p) => ({ ...p, sponsor_id: v }))}>
                <SelectTrigger><SelectValue placeholder="Select firm..." /></SelectTrigger>
                <SelectContent>{sponsors.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Task *</label>
              <Input placeholder="e.g. Send prospectus" value={addTaskForm.title} onChange={(e) => setAddTaskForm((p) => ({ ...p, title: e.target.value }))} required />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Notes</label>
              <Textarea placeholder="Additional context..." rows={2} value={addTaskForm.notes} onChange={(e) => setAddTaskForm((p) => ({ ...p, notes: e.target.value }))} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Assign to</label>
                <Select value={addTaskForm.assigned_to} onValueChange={(v) => setAddTaskForm((p) => ({ ...p, assigned_to: v }))}>
                  <SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger>
                  <SelectContent>{members.map((m) => <SelectItem key={m.id} value={m.id}>{m.full_name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Due date</label>
                <Input type="date" value={addTaskForm.due_date} onChange={(e) => setAddTaskForm((p) => ({ ...p, due_date: e.target.value }))} />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowAddTask(false)}>Cancel</Button>
              <Button type="submit" disabled={addingTask || !addTaskForm.title || !addTaskForm.sponsor_id}>
                {addingTask ? 'Adding...' : 'Add task'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}

// ─── Sponsor section (accordion card) ────────────────────────────────────────

function SponsorSection({ sponsor, members, onToggleTask, onDeleteTask, onAddTask, onDeleteFirm }: {
  sponsor: Sponsor
  members: Profile[]
  onToggleTask: (sponsorId: string, task: SponsorTask) => void
  onDeleteTask: (sponsorId: string, taskId: string) => void
  onAddTask: (sponsorId: string) => void
  onDeleteFirm: (sponsorId: string) => void
}) {
  const [expanded, setExpanded] = useState(false)
  const [showCompleted, setShowCompleted] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const tasks = sponsor.sponsor_tasks ?? []
  const outstanding = tasks
    .filter((t) => t.status !== 'completed')
    .sort((a, b) => {
      const aOver = !!(a.due_date && isPast(parseISO(a.due_date)))
      const bOver = !!(b.due_date && isPast(parseISO(b.due_date)))
      if (aOver && !bOver) return -1
      if (!aOver && bOver) return 1
      if (!a.due_date && b.due_date) return 1
      if (a.due_date && !b.due_date) return -1
      return (a.due_date ?? '').localeCompare(b.due_date ?? '')
    })
  const completed = tasks.filter((t) => t.status === 'completed')
  const overdueCount = outstanding.filter((t) => t.due_date && isPast(parseISO(t.due_date))).length

  return (
    <Card className="overflow-hidden">
      {/* Header — click to expand/collapse */}
      <div
        className="flex items-center gap-3 p-4 cursor-pointer select-none hover:bg-[#F5F7FA]/50 transition-colors"
        onClick={() => setExpanded((p) => !p)}
      >
        {/* Initials */}
        <div className={`h-9 w-9 rounded-lg flex items-center justify-center text-xs font-bold flex-shrink-0 ${getFirmColor(sponsor.name)}`}>
          {getFirmInitials(sponsor.name)}
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-0.5">
            <Link
              href={`/sponsors/${sponsor.id}`}
              onClick={(e) => e.stopPropagation()}
              className="font-semibold text-[#343C6A] hover:text-[#1814F3] transition-colors"
            >
              {sponsor.name}
            </Link>
            {overdueCount > 0 && (
              <span className="flex items-center gap-1 text-xs text-[#FF4B4A] font-medium flex-shrink-0">
                <AlertCircle className="h-3 w-3" />{overdueCount} overdue
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 text-xs text-[#718EBF]">
            <span>{sponsor.category}</span>
            {sponsor.contact_name && <span>· {sponsor.contact_name}</span>}
            {tasks.length > 0 && (
              <span>· {completed.length}/{tasks.length} tasks done</span>
            )}
          </div>
        </div>

        {/* Right */}
        <div className="flex items-center gap-2 flex-shrink-0">
          {sponsor.owner && (
            <Avatar className="h-7 w-7">
              <AvatarImage src={sponsor.owner.avatar_url ?? undefined} />
              <AvatarFallback className="text-xs bg-[#E8EDFF] text-[#1814F3]">{getInitials(sponsor.owner.full_name)}</AvatarFallback>
            </Avatar>
          )}
          <button
            onClick={(e) => { e.stopPropagation(); setConfirmDelete(true) }}
            className="p-1.5 text-slate-300 hover:text-[#FF4B4A] transition-colors rounded"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
          {expanded
            ? <ChevronUp className="h-4 w-4 text-slate-400" />
            : <ChevronDown className="h-4 w-4 text-slate-400" />
          }
        </div>
      </div>

      {/* Delete confirmation bar */}
      {confirmDelete && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 bg-[#FFF5F5] border-t border-[#FFE0EB]">
          <p className="text-sm text-[#343C6A]">
            Delete <strong>{sponsor.name}</strong> and all its tasks?
          </p>
          <div className="flex items-center gap-2 flex-shrink-0">
            <button onClick={() => setConfirmDelete(false)} className="text-xs text-[#718EBF] hover:text-[#343C6A] px-2 py-1 rounded transition-colors">
              Cancel
            </button>
            <button
              disabled={deleting}
              onClick={async (e) => {
                e.stopPropagation()
                setDeleting(true)
                await onDeleteFirm(sponsor.id)
              }}
              className="text-xs bg-[#FF4B4A] text-white px-3 py-1 rounded-lg hover:bg-red-600 transition-colors disabled:opacity-50"
            >
              {deleting ? 'Deleting...' : 'Delete'}
            </button>
          </div>
        </div>
      )}

      {/* Expanded task list */}
      {expanded && (
        <div className="border-t border-slate-100">
          {/* Outstanding tasks */}
          {outstanding.length > 0 ? (
            <div className="divide-y divide-slate-50">
              {outstanding.map((task) => {
                const taskOverdue = !!(task.due_date && isPast(parseISO(task.due_date)))
                const assignee = members.find((m) => m.id === task.assigned_to)
                return (
                  <div key={task.id} className="flex items-center gap-3 px-4 py-3 hover:bg-[#F5F7FA]/60 transition-colors">
                    <button onClick={() => onToggleTask(sponsor.id, task)} className="flex-shrink-0 text-slate-300 hover:text-[#16DBAA] transition-colors">
                      <Circle style={{ width: 16, height: 16 }} />
                    </button>
                    <div className="flex-1 min-w-0">
                      <span className={cn('text-sm font-medium', taskOverdue ? 'text-[#FF4B4A]' : 'text-[#343C6A]')}>
                        {task.title}
                      </span>
                      {task.notes && <p className="text-xs text-[#718EBF] truncate mt-0.5">{task.notes}</p>}
                    </div>
                    {assignee && (
                      <Avatar className="h-5 w-5 flex-shrink-0 hidden sm:flex">
                        <AvatarImage src={assignee.avatar_url ?? undefined} />
                        <AvatarFallback className="text-xs">{getInitials(assignee.full_name ?? '')}</AvatarFallback>
                      </Avatar>
                    )}
                    {task.due_date && (
                      <span className={cn('text-xs flex-shrink-0 hidden md:flex items-center gap-1', taskOverdue ? 'text-[#FF4B4A] font-medium' : 'text-[#718EBF]')}>
                        {taskOverdue && <AlertCircle className="h-3 w-3" />}
                        <Clock className="h-3 w-3" />
                        {format(parseISO(task.due_date), 'dd MMM')}
                      </span>
                    )}
                    <button onClick={() => onDeleteTask(sponsor.id, task.id)} className="p-1 text-slate-200 hover:text-[#FF4B4A] transition-colors rounded flex-shrink-0">
                      <Trash2 style={{ width: 14, height: 14 }} />
                    </button>
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="px-4 py-4 text-sm text-slate-300 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-[#16DBAA]" /> All tasks complete
            </div>
          )}

          {/* Completed toggle */}
          {completed.length > 0 && (
            <>
              <button
                onClick={() => setShowCompleted((p) => !p)}
                className="w-full flex items-center gap-2 px-4 py-2.5 text-xs text-slate-400 hover:bg-[#F5F7FA] transition-colors border-t border-slate-50"
              >
                {showCompleted ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                {completed.length} completed
              </button>
              {showCompleted && (
                <div className="divide-y divide-slate-50/50">
                  {completed.map((task) => (
                    <div key={task.id} className="flex items-center gap-3 px-4 py-2.5 opacity-50">
                      <button onClick={() => onToggleTask(sponsor.id, task)} className="flex-shrink-0 text-[#16DBAA]">
                        <CheckCircle2 style={{ width: 16, height: 16 }} />
                      </button>
                      <span className="flex-1 text-sm text-slate-400 line-through truncate">{task.title}</span>
                      <button onClick={() => onDeleteTask(sponsor.id, task.id)} className="p-1 text-slate-200 hover:text-[#FF4B4A] transition-colors rounded flex-shrink-0">
                        <Trash2 style={{ width: 14, height: 14 }} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {/* Add task */}
          <div className="border-t border-slate-50 px-4 py-2.5">
            <button
              onClick={() => onAddTask(sponsor.id)}
              className="text-xs text-[#718EBF] hover:text-[#1814F3] flex items-center gap-1.5 transition-colors"
            >
              <Plus className="h-3.5 w-3.5" /> Add task
            </button>
          </div>
        </div>
      )}
    </Card>
  )
}
