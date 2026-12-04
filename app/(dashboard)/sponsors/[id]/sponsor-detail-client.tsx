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
  ArrowLeft, Pencil, Trash2, AlertCircle, AlertTriangle,
  Plus, CheckCircle2, Circle, ChevronDown, ChevronUp, Clock,
} from 'lucide-react'
import { cn, getInitials } from '@/lib/utils'
import type { Profile } from '@/types'
import { format, isPast, parseISO } from 'date-fns'
import Link from 'next/link'
import {
  type Sponsor, type SponsorStatus, type SponsorTask,
  STAGE_CONFIG, PIPELINE_STAGES, CATEGORIES,
  getFirmColor, getFirmInitials, isOverdue, getPipelineProgress,
} from '../sponsors-client'

// ─── Component ───────────────────────────────────────────────────────────────

export function SponsorDetailClient({ sponsor: initialSponsor, initialTasks, members, currentProfile }: {
  sponsor: Sponsor
  initialTasks: SponsorTask[]
  members: Profile[]
  currentProfile: Profile
}) {
  const router = useRouter()

  // ── Sponsor state ──
  const [sponsor, setSponsor] = useState<Sponsor>(initialSponsor)
  const [showEdit, setShowEdit] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [editForm, setEditForm] = useState({
    name: sponsor.name,
    category: sponsor.category,
    status: sponsor.status,
    owner_id: sponsor.owner_id ?? '',
    contact_name: sponsor.contact_name ?? '',
    contact_notes: sponsor.contact_notes ?? '',
    follow_up_date: sponsor.follow_up_date ?? '',
    notes: sponsor.notes ?? '',
  })

  // ── Task state ──
  const [tasks, setTasks] = useState<SponsorTask[]>(initialTasks)
  const [showAddTask, setShowAddTask] = useState(false)
  const [addingTask, setAddingTask] = useState(false)
  const [editingTask, setEditingTask] = useState<SponsorTask | null>(null)
  const [editTaskSaving, setEditTaskSaving] = useState(false)
  const [showCompleted, setShowCompleted] = useState(false)
  const [taskForm, setTaskForm] = useState({ title: '', notes: '', assigned_to: '', due_date: '' })
  const [editTaskForm, setEditTaskForm] = useState({ title: '', notes: '', assigned_to: '', due_date: '' })

  // ── Computed ──
  const overdueSponsor = isOverdue(sponsor)
  const cfg = STAGE_CONFIG[sponsor.status]
  const pipelineIdx = PIPELINE_STAGES.indexOf(sponsor.status)
  const progress = getPipelineProgress(sponsor.status)
  const inPipeline = sponsor.status !== 'signed' && sponsor.status !== 'declined'

  const { outstanding, overdueTasks, upcoming, completed } = useMemo(() => {
    const outstanding = tasks.filter((t) => t.status !== 'completed')
    const completed = tasks.filter((t) => t.status === 'completed')
    const overdueTasks = outstanding.filter((t) => t.due_date && isPast(parseISO(t.due_date)))
    const upcoming = outstanding
      .filter((t) => !t.due_date || !isPast(parseISO(t.due_date)))
      .sort((a, b) => {
        if (!a.due_date && !b.due_date) return 0
        if (!a.due_date) return 1
        if (!b.due_date) return -1
        return a.due_date.localeCompare(b.due_date)
      })
    return { outstanding, overdueTasks, upcoming, completed }
  }, [tasks])

  // ── Sponsor CRUD ──
  async function saveEdit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    const res = await fetch('/api/sponsors', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sponsorId: sponsor.id,
        name: editForm.name, category: editForm.category, status: editForm.status,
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
      setSponsor((prev) => ({ ...prev, ...editForm, owner_id: editForm.owner_id || null, owner }))
      setShowEdit(false)
      router.refresh()
    }
    setSaving(false)
  }

  async function deleteSponsor() {
    setDeleting(true)
    const res = await fetch('/api/sponsors', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sponsorId: sponsor.id }),
    })
    if (res.ok) { router.push('/sponsors'); router.refresh() }
    else setDeleting(false)
  }

  async function updateStage(status: SponsorStatus) {
    const res = await fetch('/api/sponsors', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sponsorId: sponsor.id, status }),
    })
    if (res.ok) {
      setSponsor((prev) => ({ ...prev, status }))
      setEditForm((prev) => ({ ...prev, status }))
      router.refresh()
    }
  }

  // ── Task CRUD ──
  async function addTask(e: React.FormEvent) {
    e.preventDefault()
    if (!taskForm.title) return
    setAddingTask(true)
    const res = await fetch('/api/sponsor-tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sponsor_id: sponsor.id,
        title: taskForm.title,
        notes: taskForm.notes || null,
        assigned_to: taskForm.assigned_to || null,
        due_date: taskForm.due_date || null,
        status: 'not_started',
      }),
    })
    if (res.ok) {
      const { task } = await res.json()
      setTasks((prev) => [...prev, task as SponsorTask])
      setTaskForm({ title: '', notes: '', assigned_to: '', due_date: '' })
      setShowAddTask(false)
      router.refresh()
    }
    setAddingTask(false)
  }

  async function toggleTaskStatus(task: SponsorTask) {
    const newStatus = task.status === 'completed' ? 'not_started' : 'completed'
    const res = await fetch('/api/sponsor-tasks', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ taskId: task.id, status: newStatus }),
    })
    if (res.ok) {
      setTasks((prev) => prev.map((t) => t.id === task.id ? { ...t, status: newStatus } : t))
      router.refresh()
    }
  }

  async function updateTaskAssignee(taskId: string, assignedTo: string) {
    const res = await fetch('/api/sponsor-tasks', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ taskId, assigned_to: assignedTo || null }),
    })
    if (res.ok) {
      const assignee = members.find((m) => m.id === assignedTo)
      setTasks((prev) => prev.map((t) => t.id === taskId
        ? { ...t, assigned_to: assignedTo || null, assignee: assignee ? { id: assignee.id, full_name: assignee.full_name ?? '', avatar_url: assignee.avatar_url } : null }
        : t
      ))
    }
  }

  function openEditTask(task: SponsorTask) {
    setEditingTask(task)
    setEditTaskForm({
      title: task.title,
      notes: task.notes ?? '',
      assigned_to: task.assigned_to ?? '',
      due_date: task.due_date ?? '',
    })
  }

  async function saveTaskEdit(e: React.FormEvent) {
    e.preventDefault()
    if (!editingTask) return
    setEditTaskSaving(true)
    const res = await fetch('/api/sponsor-tasks', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        taskId: editingTask.id,
        title: editTaskForm.title,
        notes: editTaskForm.notes || null,
        assigned_to: editTaskForm.assigned_to || null,
        due_date: editTaskForm.due_date || null,
      }),
    })
    if (res.ok) {
      const assignee = members.find((m) => m.id === editTaskForm.assigned_to)
      setTasks((prev) => prev.map((t) => t.id === editingTask.id
        ? {
            ...t,
            title: editTaskForm.title,
            notes: editTaskForm.notes || null,
            assigned_to: editTaskForm.assigned_to || null,
            due_date: editTaskForm.due_date || null,
            assignee: assignee ? { id: assignee.id, full_name: assignee.full_name ?? '', avatar_url: assignee.avatar_url } : null,
          }
        : t
      ))
      setEditingTask(null)
      router.refresh()
    }
    setEditTaskSaving(false)
  }

  async function deleteTask(taskId: string) {
    const res = await fetch('/api/sponsor-tasks', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ taskId }),
    })
    if (res.ok) {
      setTasks((prev) => prev.filter((t) => t.id !== taskId))
      router.refresh()
    }
  }

  // ── Render ──
  return (
    <div className="space-y-6">
      <Link href="/sponsors" className="inline-flex items-center gap-2 text-sm text-[#718EBF] hover:text-[#343C6A] transition-colors">
        <ArrowLeft className="h-4 w-4" /> All sponsors
      </Link>

      {/* Header */}
      <div className="bg-gradient-to-br from-[#4D7EF7] to-[#93B5FC] rounded-2xl p-6 text-white">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-4">
            <div className="h-14 w-14 rounded-2xl bg-white/20 flex items-center justify-center text-xl font-bold flex-shrink-0">
              {getFirmInitials(sponsor.name)}
            </div>
            <div>
              <h1 className="text-2xl font-bold mb-1">{sponsor.name}</h1>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm text-blue-100">{sponsor.category}</span>
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${cfg.badge} ${cfg.text}`}>{cfg.label}</span>
                {overdueSponsor && (
                  <span className="flex items-center gap-1 text-xs bg-[#FF4B4A]/80 px-2 py-0.5 rounded-full">
                    <AlertCircle className="h-3 w-3" /> Follow-up overdue
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button onClick={() => setShowEdit(true)} variant="secondary" className="bg-white/20 border-white/30 text-white hover:bg-white/30 gap-2">
              <Pencil className="h-4 w-4" /> Edit
            </Button>
            <Button onClick={() => setShowDeleteConfirm(true)} variant="secondary" className="bg-white/10 border-white/20 text-white/80 hover:bg-red-500/80 hover:border-red-400">
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Pipeline progress in header for in-pipeline firms */}
        {inPipeline && (
          <div className="mt-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-blue-100">Pipeline progress</span>
              <span className="text-sm font-semibold">Stage {pipelineIdx + 1} of 7</span>
            </div>
            <div className="h-2 bg-white/20 rounded-full overflow-hidden">
              <div className="h-full bg-white rounded-full transition-all" style={{ width: `${progress}%` }} />
            </div>
          </div>
        )}
      </div>

      {/* Pipeline stepper */}
      <Card>
        <CardContent className="p-5">
          <h3 className="text-sm font-semibold text-[#343C6A] mb-4">Pipeline stages</h3>
          <div className="flex items-stretch gap-1 overflow-x-auto pb-1">
            {PIPELINE_STAGES.map((stage, i) => {
              const isActive = sponsor.status === stage
              const isDone = pipelineIdx > i && pipelineIdx !== -1
              const stageCfg = STAGE_CONFIG[stage]
              return (
                <button
                  key={stage}
                  onClick={() => updateStage(stage)}
                  title={`Move to: ${stageCfg.label}`}
                  className={cn(
                    'flex-1 min-w-[72px] text-center px-2 py-2.5 rounded-lg text-xs font-medium transition-all border',
                    isActive
                      ? 'bg-[#1814F3] text-white border-[#1814F3]'
                      : isDone
                        ? 'bg-[#DCF5F1] text-[#16DBAA] border-[#DCF5F1]'
                        : 'bg-[#F5F7FA] text-slate-400 border-transparent hover:bg-[#E8EDFF] hover:text-[#1814F3]'
                  )}
                >
                  {stageCfg.label}
                </button>
              )
            })}
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 flex gap-2">
            <button
              onClick={() => updateStage('signed')}
              className={cn(
                'text-xs px-3 py-1.5 rounded-full font-medium border transition-colors',
                sponsor.status === 'signed'
                  ? 'bg-[#DCF5F1] text-[#16DBAA] border-[#DCF5F1]'
                  : 'border-slate-200 text-slate-400 hover:bg-[#DCF5F1] hover:text-[#16DBAA] hover:border-[#DCF5F1]'
              )}
            >
              ✓ Signed
            </button>
            <button
              onClick={() => updateStage('declined')}
              className={cn(
                'text-xs px-3 py-1.5 rounded-full font-medium border transition-colors',
                sponsor.status === 'declined'
                  ? 'bg-[#FFE0EB] text-[#FF4B4A] border-[#FFE0EB]'
                  : 'border-slate-200 text-slate-400 hover:bg-[#FFE0EB] hover:text-[#FF4B4A] hover:border-[#FFE0EB]'
              )}
            >
              ✗ Declined
            </button>
          </div>
        </CardContent>
      </Card>

      {/* Info cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardContent className="p-5">
            <h3 className="text-sm font-semibold text-[#343C6A] mb-3">Contact</h3>
            {sponsor.contact_name ? (
              <div className="space-y-1">
                <p className="text-sm font-medium text-[#343C6A]">{sponsor.contact_name}</p>
                {sponsor.contact_notes && <p className="text-sm text-[#718EBF]">{sponsor.contact_notes}</p>}
              </div>
            ) : (
              <p className="text-sm text-slate-300">No contact — click Edit to add</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <h3 className="text-sm font-semibold text-[#343C6A] mb-3">Owner & follow-up</h3>
            <div className="space-y-3">
              {sponsor.owner ? (
                <div className="flex items-center gap-2">
                  <Avatar className="h-7 w-7">
                    <AvatarImage src={sponsor.owner.avatar_url ?? undefined} />
                    <AvatarFallback className="text-xs bg-[#E8EDFF] text-[#1814F3]">{getInitials(sponsor.owner.full_name)}</AvatarFallback>
                  </Avatar>
                  <span className="text-sm text-[#343C6A]">{sponsor.owner.full_name}</span>
                </div>
              ) : (
                <p className="text-sm text-slate-300">No owner assigned</p>
              )}
              {sponsor.follow_up_date ? (
                <div className={cn('flex items-center gap-2', overdueSponsor && 'text-[#FF4B4A]')}>
                  {overdueSponsor && <AlertCircle className="h-4 w-4 flex-shrink-0" />}
                  <span className="text-sm font-medium">
                    Follow-up: {format(parseISO(sponsor.follow_up_date), 'dd MMM yyyy')}
                    {overdueSponsor && ' (overdue)'}
                  </span>
                </div>
              ) : (
                <p className="text-sm text-slate-300">No follow-up date set</p>
              )}
            </div>
          </CardContent>
        </Card>

        {sponsor.notes && (
          <Card className="md:col-span-2">
            <CardContent className="p-5">
              <h3 className="text-sm font-semibold text-[#343C6A] mb-2">Notes</h3>
              <p className="text-sm text-[#718EBF] whitespace-pre-wrap">{sponsor.notes}</p>
            </CardContent>
          </Card>
        )}
      </div>

      {/* ── Tasks ── */}
      <Card>
        {/* Tasks header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-50">
          <div>
            <h3 className="text-sm font-semibold text-[#343C6A]">Tasks</h3>
            <p className="text-xs text-[#718EBF] mt-0.5">
              {outstanding.length} outstanding
              {overdueTasks.length > 0 && <span className="text-[#FF4B4A]"> · {overdueTasks.length} overdue</span>}
              {completed.length > 0 && ` · ${completed.length} done`}
            </p>
          </div>
          <Button size="sm" onClick={() => setShowAddTask(true)} className="gap-1.5">
            <Plus className="h-3.5 w-3.5" /> Add task
          </Button>
        </div>

        {tasks.length === 0 ? (
          <div className="p-10 text-center">
            <CheckCircle2 className="h-8 w-8 mx-auto mb-2 text-slate-100" />
            <p className="text-sm text-slate-300">No tasks yet — add one to start tracking</p>
          </div>
        ) : (
          <div>
            {/* Overdue section */}
            {overdueTasks.length > 0 && (
              <div>
                <div className="px-5 py-2.5 bg-[#FFF5F5] border-b border-[#FFE0EB] flex items-center gap-1.5">
                  <AlertCircle className="h-3.5 w-3.5 text-[#FF4B4A]" />
                  <span className="text-xs font-semibold text-[#FF4B4A] uppercase tracking-wider">Overdue ({overdueTasks.length})</span>
                </div>
                <div className="divide-y divide-slate-50">
                  {overdueTasks.map((task) => (
                    <TaskRow
                      key={task.id}
                      task={task}
                      members={members}
                      onToggle={toggleTaskStatus}
                      onAssigneeChange={updateTaskAssignee}
                      onEdit={openEditTask}
                      onDelete={deleteTask}
                      overdue
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Outstanding section */}
            {upcoming.length > 0 && (
              <div>
                {overdueTasks.length > 0 && (
                  <div className="px-5 py-2.5 bg-[#F5F7FA] border-b border-slate-100">
                    <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Outstanding ({upcoming.length})</span>
                  </div>
                )}
                <div className="divide-y divide-slate-50">
                  {upcoming.map((task) => (
                    <TaskRow
                      key={task.id}
                      task={task}
                      members={members}
                      onToggle={toggleTaskStatus}
                      onAssigneeChange={updateTaskAssignee}
                      onEdit={openEditTask}
                      onDelete={deleteTask}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* All caught up */}
            {outstanding.length === 0 && tasks.length > 0 && (
              <div className="p-6 text-center">
                <CheckCircle2 className="h-7 w-7 mx-auto mb-1.5 text-[#16DBAA]" />
                <p className="text-sm text-[#718EBF]">All tasks complete</p>
              </div>
            )}

            {/* Completed section */}
            {completed.length > 0 && (
              <div className="border-t border-slate-100">
                <button
                  onClick={() => setShowCompleted((p) => !p)}
                  className="w-full px-5 py-3 flex items-center justify-between hover:bg-[#F5F7FA] transition-colors"
                >
                  <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    Completed ({completed.length})
                  </span>
                  {showCompleted ? <ChevronUp className="h-4 w-4 text-slate-300" /> : <ChevronDown className="h-4 w-4 text-slate-300" />}
                </button>
                {showCompleted && (
                  <div className="divide-y divide-slate-50 opacity-60">
                    {completed.map((task) => (
                      <TaskRow
                        key={task.id}
                        task={task}
                        members={members}
                        onToggle={toggleTaskStatus}
                        onAssigneeChange={updateTaskAssignee}
                        onEdit={openEditTask}
                        onDelete={deleteTask}
                        done
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </Card>

      {/* ── Add task dialog ── */}
      <Dialog open={showAddTask} onOpenChange={setShowAddTask}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Add task</DialogTitle></DialogHeader>
          <form onSubmit={addTask} className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Task *</label>
              <Input placeholder="e.g. Send prospectus" value={taskForm.title} onChange={(e) => setTaskForm((p) => ({ ...p, title: e.target.value }))} required />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Notes</label>
              <Textarea placeholder="Additional context..." rows={2} value={taskForm.notes} onChange={(e) => setTaskForm((p) => ({ ...p, notes: e.target.value }))} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Assign to</label>
                <Select value={taskForm.assigned_to} onValueChange={(v) => setTaskForm((p) => ({ ...p, assigned_to: v }))}>
                  <SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger>
                  <SelectContent>
                    {members.map((m) => <SelectItem key={m.id} value={m.id}>{m.full_name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Due date</label>
                <Input type="date" value={taskForm.due_date} onChange={(e) => setTaskForm((p) => ({ ...p, due_date: e.target.value }))} />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowAddTask(false)}>Cancel</Button>
              <Button type="submit" disabled={addingTask || !taskForm.title}>{addingTask ? 'Adding...' : 'Add task'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ── Edit task dialog ── */}
      <Dialog open={!!editingTask} onOpenChange={() => setEditingTask(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Edit task</DialogTitle></DialogHeader>
          <form onSubmit={saveTaskEdit} className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Task *</label>
              <Input value={editTaskForm.title} onChange={(e) => setEditTaskForm((p) => ({ ...p, title: e.target.value }))} required />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Notes</label>
              <Textarea rows={2} value={editTaskForm.notes} onChange={(e) => setEditTaskForm((p) => ({ ...p, notes: e.target.value }))} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Assign to</label>
                <Select value={editTaskForm.assigned_to || '__none__'} onValueChange={(v) => setEditTaskForm((p) => ({ ...p, assigned_to: v === '__none__' ? '' : v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">Unassigned</SelectItem>
                    {members.map((m) => <SelectItem key={m.id} value={m.id}>{m.full_name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Due date</label>
                <Input type="date" value={editTaskForm.due_date} onChange={(e) => setEditTaskForm((p) => ({ ...p, due_date: e.target.value }))} />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditingTask(null)}>Cancel</Button>
              <Button type="submit" disabled={editTaskSaving || !editTaskForm.title}>{editTaskSaving ? 'Saving...' : 'Save changes'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ── Edit sponsor dialog ── */}
      <Dialog open={showEdit} onOpenChange={setShowEdit}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Edit {sponsor.name}</DialogTitle></DialogHeader>
          <form onSubmit={saveEdit} className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Firm name *</label>
              <Input value={editForm.name} onChange={(e) => setEditForm((p) => ({ ...p, name: e.target.value }))} required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Category</label>
                <Select value={editForm.category} onValueChange={(v) => setEditForm((p) => ({ ...p, category: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Stage</label>
                <Select value={editForm.status} onValueChange={(v) => setEditForm((p) => ({ ...p, status: v as SponsorStatus }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{Object.entries(STAGE_CONFIG).map(([v, c]) => <SelectItem key={v} value={v}>{c.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Owner</label>
              <Select value={editForm.owner_id || '__none__'} onValueChange={(v) => setEditForm((p) => ({ ...p, owner_id: v === '__none__' ? '' : v }))}>
                <SelectTrigger><SelectValue placeholder="Assign owner..." /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">No owner</SelectItem>
                  {members.map((m) => <SelectItem key={m.id} value={m.id}>{m.full_name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Contact name</label>
                <Input placeholder="Jane Smith" value={editForm.contact_name} onChange={(e) => setEditForm((p) => ({ ...p, contact_name: e.target.value }))} />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Follow-up date</label>
                <Input type="date" value={editForm.follow_up_date} onChange={(e) => setEditForm((p) => ({ ...p, follow_up_date: e.target.value }))} />
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Contact notes</label>
              <Input placeholder="LinkedIn, email, phone..." value={editForm.contact_notes} onChange={(e) => setEditForm((p) => ({ ...p, contact_notes: e.target.value }))} />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Notes</label>
              <Textarea rows={3} value={editForm.notes} onChange={(e) => setEditForm((p) => ({ ...p, notes: e.target.value }))} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowEdit(false)}>Cancel</Button>
              <Button type="submit" disabled={saving || !editForm.name}>{saving ? 'Saving...' : 'Save changes'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ── Delete confirm ── */}
      <Dialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <div className="flex items-center gap-3 mb-1">
              <div className="h-10 w-10 rounded-full bg-[#FFE0EB] flex items-center justify-center flex-shrink-0">
                <AlertTriangle className="h-5 w-5 text-[#FF4B4A]" />
              </div>
              <DialogTitle>Delete sponsor?</DialogTitle>
            </div>
          </DialogHeader>
          <p className="text-sm text-[#718EBF]">
            This will permanently delete <strong className="text-[#343C6A]">{sponsor.name}</strong> and all its tasks.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDeleteConfirm(false)}>Cancel</Button>
            <Button disabled={deleting} onClick={deleteSponsor} className="bg-[#FF4B4A] hover:bg-red-600 text-white">
              {deleting ? 'Deleting...' : 'Delete'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

// ─── Task row ─────────────────────────────────────────────────────────────────

function TaskRow({ task, members, onToggle, onAssigneeChange, onEdit, onDelete, overdue, done }: {
  task: SponsorTask
  members: Profile[]
  onToggle: (task: SponsorTask) => void
  onAssigneeChange: (taskId: string, assignedTo: string) => void
  onEdit: (task: SponsorTask) => void
  onDelete: (taskId: string) => void
  overdue?: boolean
  done?: boolean
}) {
  const isTaskOverdue = overdue || (task.due_date && !done && isPast(parseISO(task.due_date)))

  return (
    <div className={cn('flex items-start gap-3 px-5 py-3 hover:bg-[#F5F7FA]/50 transition-colors', done && 'opacity-60')}>
      {/* Toggle */}
      <button
        onClick={() => onToggle(task)}
        className="mt-0.5 flex-shrink-0 text-slate-300 hover:text-[#1814F3] transition-colors"
      >
        {done
          ? <CheckCircle2 className="h-4.5 w-4.5 text-[#16DBAA]" style={{ width: 18, height: 18 }} />
          : <Circle className="h-4.5 w-4.5" style={{ width: 18, height: 18 }} />
        }
      </button>

      {/* Title + notes */}
      <div className="flex-1 min-w-0">
        <p className={cn('text-sm font-medium text-[#343C6A]', done && 'line-through text-slate-400')}>
          {task.title}
        </p>
        {task.notes && <p className="text-xs text-[#718EBF] mt-0.5 line-clamp-1">{task.notes}</p>}
      </div>

      {/* Assignee */}
      <div className="flex-shrink-0 hidden sm:block">
        <Select
          value={task.assigned_to ?? '__none__'}
          onValueChange={(v) => onAssigneeChange(task.id, v === '__none__' ? '' : v)}
        >
          <SelectTrigger className="h-7 text-xs w-32 border-0 bg-[#F5F7FA] hover:bg-[#E8EDFF]">
            <SelectValue placeholder="Assign..." />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__none__">Unassigned</SelectItem>
            {members.map((m) => (
              <SelectItem key={m.id} value={m.id}>{m.full_name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Due date */}
      {task.due_date && (
        <div className={cn('flex-shrink-0 flex items-center gap-1 text-xs hidden md:flex', isTaskOverdue ? 'text-[#FF4B4A] font-medium' : 'text-[#718EBF]')}>
          {isTaskOverdue && <AlertCircle className="h-3 w-3" />}
          <Clock className="h-3 w-3" />
          {format(parseISO(task.due_date), 'dd MMM')}
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center gap-1 flex-shrink-0">
        {!done && (
          <button onClick={() => onEdit(task)} className="p-1 text-slate-200 hover:text-[#1814F3] transition-colors rounded">
            <Pencil className="h-3.5 w-3.5" />
          </button>
        )}
        <button onClick={() => onDelete(task.id)} className="p-1 text-slate-200 hover:text-[#FF4B4A] transition-colors rounded">
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  )
}
