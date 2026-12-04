'use client'
import { useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Plus, Search, Clock, Trash2, Lock, Pencil } from 'lucide-react'
import { cn, formatDate, getInitials, getRoleLabel, PORTFOLIO_COLORS, STATUS_CONFIG } from '@/lib/utils'
import { PORTFOLIO_LABELS } from '@/types'
import type { Task, Profile, Portfolio, TaskStatus } from '@/types'
import Link from 'next/link'

type AnyTask = Task & { _is_event_task?: boolean; _event_name?: string }

const PORTFOLIOS = Object.entries(PORTFOLIO_LABELS) as [Portfolio, string][]
const STATUSES: [TaskStatus, { label: string }][] = [
  ['not_started', { label: 'Outstanding' }],
  ['completed', { label: 'Completed' }],
]

export function TasksClient({ initialTasks, members, currentProfile }: {
  initialTasks: AnyTask[]
  members: Profile[]
  currentProfile: Profile
}) {
  const supabase = createClient()
  const router = useRouter()
  const [tasks, setTasks] = useState<AnyTask[]>(initialTasks)
  const [search, setSearch] = useState('')
  const [filterStatus, setFilterStatus] = useState<string>('all')
  const [filterPortfolio, setFilterPortfolio] = useState<string>('all')
  const [showCreate, setShowCreate] = useState(false)
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState({ title: '', notes: '', assigned_to: '', portfolio: '', due_date: '', is_private: false })
  const [editingTask, setEditingTask] = useState<AnyTask | null>(null)
  const [editForm, setEditForm] = useState({ title: '', notes: '', portfolio: '', due_date: '', assigned_to: '' })
  const [editSaving, setEditSaving] = useState(false)

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (search && !t.title.toLowerCase().includes(search.toLowerCase())) return false
      // Normalise in_progress → not_started for filtering
      const effectiveStatus = t.status === 'in_progress' ? 'not_started' : t.status
      if (filterStatus !== 'all' && effectiveStatus !== filterStatus) return false
      if (filterPortfolio !== 'all' && t.portfolio !== filterPortfolio) return false
      return true
    })
  }, [tasks, search, filterStatus, filterPortfolio])

  const grouped = useMemo(() => {
    const g: Record<string, AnyTask[]> = { not_started: [], completed: [] }
    filteredTasks.forEach((t) => {
      const key = t.status === 'completed' ? 'completed' : 'not_started'
      g[key].push(t)
    })
    return g
  }, [filteredTasks])

  async function createTask(e: React.FormEvent) {
    e.preventDefault()
    if (!form.title || !form.portfolio || !form.assigned_to) return
    setCreating(true)
    const { data, error } = await supabase.from('tasks').insert({
      title: form.title,
      notes: form.notes || null,
      assigned_to: form.assigned_to,
      assigned_by: currentProfile.id,
      portfolio: form.portfolio,
      due_date: form.due_date || null,
      status: 'not_started',
      is_private: form.is_private,
    }).select(`*, assignee:profiles!tasks_assigned_to_fkey(id,full_name,avatar_url,email,role), assigner:profiles!tasks_assigned_by_fkey(id,full_name,avatar_url)`).single()

    if (!error && data) {
      setTasks((prev) => [data as AnyTask, ...prev])
      setForm({ title: '', notes: '', assigned_to: '', portfolio: '', due_date: '', is_private: false })
      setShowCreate(false)
      router.refresh()
      await fetch('/api/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'task_assigned', taskId: data.id }),
      })
    }
    setCreating(false)
  }

  async function updateStatus(taskId: string, status: TaskStatus) {
    const task = tasks.find((t) => t.id === taskId)
    const res = await fetch('/api/tasks', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ taskId, isEventTask: !!task?._is_event_task, status }),
    })
    if (res.ok) {
      setTasks((prev) => prev.map((t) => t.id === taskId ? { ...t, status } : t))
      router.refresh()
    }
  }

  function openEdit(task: AnyTask) {
    setEditingTask(task)
    setEditForm({
      title: task.title,
      notes: task.notes ?? '',
      portfolio: task.portfolio,
      due_date: task.due_date ?? '',
      assigned_to: task.assigned_to ?? '',
    })
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault()
    if (!editingTask) return
    setEditSaving(true)
    const res = await fetch('/api/tasks', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        taskId: editingTask.id,
        isEventTask: false,
        title: editForm.title,
        notes: editForm.notes || null,
        portfolio: editForm.portfolio,
        due_date: editForm.due_date || null,
        assigned_to: editForm.assigned_to || null,
      }),
    })
    if (res.ok) {
      const assignee = members.find((m) => m.id === editForm.assigned_to)
      setTasks((prev) => prev.map((t) =>
        t.id === editingTask.id
          ? { ...t, ...editForm, portfolio: editForm.portfolio as Portfolio, notes: editForm.notes || null, due_date: editForm.due_date || null, assigned_to: editForm.assigned_to || null, assignee: assignee as AnyTask['assignee'] }
          : t
      ))
      setEditingTask(null)
      router.refresh()
    }
    setEditSaving(false)
  }

  async function deleteTask(taskId: string) {
    const task = tasks.find((t) => t.id === taskId)
    const isEventTask = !!task?._is_event_task
    const res = await fetch('/api/tasks', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      // Event tasks: unassign from user (task stays in event); regular tasks: fully delete
      body: JSON.stringify({ taskId, isEventTask, unassignOnly: isEventTask }),
    })
    if (res.ok) {
      setTasks((prev) => prev.filter((t) => t.id !== taskId))
      router.refresh()
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#343C6A]">Tasks</h1>
          <p className="text-sm text-[#718EBF] mt-0.5">{tasks.length} total</p>
        </div>
        <Button onClick={() => setShowCreate(true)} className="gap-2">
          <Plus className="h-4 w-4" /> New task
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input placeholder="Search tasks..." className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-36"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {STATUSES.map(([v, c]) => <SelectItem key={v} value={v}>{c.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filterPortfolio} onValueChange={setFilterPortfolio}>
          <SelectTrigger className="w-40"><SelectValue placeholder="Portfolio" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All portfolios</SelectItem>
            {PORTFOLIOS.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* Task columns */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {(['not_started', 'completed'] as TaskStatus[]).map((status) => {
          const cfg = STATUS_CONFIG[status]
          const col = grouped[status]
          return (
            <div key={status}>
              <div className="flex items-center gap-2 mb-3">
                <span className={`text-xs font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full ${cfg.bg} ${cfg.text}`}>
                  {cfg.label}
                </span>
                <span className="text-xs text-slate-400 font-medium">{col.length}</span>
              </div>
              <div className="space-y-3">
                {col.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    onStatusChange={updateStatus}
                    onDelete={deleteTask}
                    onEdit={task._is_event_task ? undefined : openEdit}
                  />
                ))}
                {col.length === 0 && (
                  <div className="rounded-xl border-2 border-dashed border-slate-100 py-6 text-center text-sm text-slate-300">
                    No tasks
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {/* Edit task dialog */}
      <Dialog open={!!editingTask} onOpenChange={() => setEditingTask(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Edit task</DialogTitle></DialogHeader>
          <form onSubmit={saveEdit} className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Task title *</label>
              <Input value={editForm.title} onChange={(e) => setEditForm((p) => ({ ...p, title: e.target.value }))} required />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Notes</label>
              <Textarea value={editForm.notes} onChange={(e) => setEditForm((p) => ({ ...p, notes: e.target.value }))} rows={3} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Portfolio *</label>
                <Select value={editForm.portfolio} onValueChange={(v) => setEditForm((p) => ({ ...p, portfolio: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {PORTFOLIOS.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Due date</label>
                <Input type="date" value={editForm.due_date} onChange={(e) => setEditForm((p) => ({ ...p, due_date: e.target.value }))} />
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Assign to *</label>
              <Select value={editForm.assigned_to} onValueChange={(v) => setEditForm((p) => ({ ...p, assigned_to: v }))}>
                <SelectTrigger><SelectValue placeholder="Select member..." /></SelectTrigger>
                <SelectContent>
                  {members.map((m) => <SelectItem key={m.id} value={m.id}>{m.full_name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditingTask(null)}>Cancel</Button>
              <Button type="submit" disabled={editSaving || !editForm.title || !editForm.portfolio}>{editSaving ? 'Saving...' : 'Save changes'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Create task dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Create task</DialogTitle>
          </DialogHeader>
          <form onSubmit={createTask} className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Task title *</label>
              <Input placeholder="e.g. Draft sponsor recap" value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} required />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Notes</label>
              <Textarea placeholder="Context, links, what done looks like..." value={form.notes} onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))} rows={3} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Portfolio *</label>
                <Select value={form.portfolio} onValueChange={(v) => setForm((p) => ({ ...p, portfolio: v }))}>
                  <SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger>
                  <SelectContent>
                    {PORTFOLIOS.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Due date</label>
                <Input type="date" value={form.due_date} onChange={(e) => setForm((p) => ({ ...p, due_date: e.target.value }))} />
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Assign to *</label>
              <Select value={form.assigned_to} onValueChange={(v) => setForm((p) => ({ ...p, assigned_to: v }))}>
                <SelectTrigger><SelectValue placeholder="Select member..." /></SelectTrigger>
                <SelectContent>
                  {members.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.full_name} ({getRoleLabel(m.role)})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <label className="flex items-center gap-3 cursor-pointer select-none">
              <div
                role="checkbox"
                aria-checked={form.is_private}
                onClick={() => setForm((p) => ({ ...p, is_private: !p.is_private }))}
                className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors flex-shrink-0 ${form.is_private ? 'bg-[#1814F3]' : 'bg-slate-200'}`}
              >
                <span className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${form.is_private ? 'translate-x-4' : 'translate-x-0.5'}`} />
              </div>
              <div>
                <div className="flex items-center gap-1.5 text-sm font-medium text-[#343C6A]">
                  <Lock className="h-3.5 w-3.5" /> Private task
                </div>
                <p className="text-xs text-[#718EBF]">Only visible to you and the assignee</p>
              </div>
            </label>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
              <Button type="submit" disabled={creating || !form.title || !form.portfolio || !form.assigned_to}>
                {creating ? 'Creating...' : 'Create task'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function TaskCard({ task, onStatusChange, onDelete, onEdit }: {
  task: AnyTask
  onStatusChange: (id: string, status: TaskStatus) => void
  onDelete: (id: string) => void
  onEdit?: (task: AnyTask) => void
}) {
  const portColors = PORTFOLIO_COLORS[task.portfolio as Portfolio]
  const statusCfg = STATUS_CONFIG[task.status === 'in_progress' ? 'not_started' : task.status]
  const done = task.status === 'completed'

  return (
    <Card className="p-4 hover:shadow-md transition-shadow">
      <div className="flex items-start gap-2 mb-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <p className={cn('text-sm font-medium text-[#343C6A]', done && 'line-through text-slate-400')}>{task.title}</p>
            {task.is_private && <Lock className="h-3 w-3 text-slate-300 flex-shrink-0" />}
          </div>
          {task.notes && <p className="text-xs text-[#718EBF] mt-1 line-clamp-2">{task.notes}</p>}
          {task._event_name && (
            <Link href={`/events/${task.event_id}`} className="inline-flex mt-1" onClick={(e) => e.stopPropagation()}>
              <span className="text-xs bg-[#E8EDFF] text-[#1814F3] px-1.5 py-0.5 rounded-full font-medium hover:bg-[#d4dbff] transition-colors">
                {task._event_name}
              </span>
            </Link>
          )}
        </div>
        {task.assignee && (
          <Avatar className="h-6 w-6 flex-shrink-0">
            <AvatarImage src={task.assignee.avatar_url ?? undefined} />
            <AvatarFallback className="text-xs">{getInitials(task.assignee.full_name)}</AvatarFallback>
          </Avatar>
        )}
      </div>
      <div className="flex items-center gap-2 flex-wrap">
        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${portColors.bg} ${portColors.text}`}>
          {PORTFOLIO_LABELS[task.portfolio]}
        </span>
        {task.due_date && (
          <span className="text-xs text-[#718EBF] flex items-center gap-1">
            <Clock className="h-3 w-3" />{formatDate(task.due_date)}
          </span>
        )}
        <div className="ml-auto flex items-center gap-1">
          <Select value={done ? 'completed' : 'not_started'} onValueChange={(v) => onStatusChange(task.id, v as TaskStatus)}>
            <SelectTrigger className={`h-6 text-xs border-0 px-2 w-auto ${statusCfg.bg} ${statusCfg.text}`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="not_started">Outstanding</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
            </SelectContent>
          </Select>
          {onEdit && (
            <button onClick={() => onEdit(task)} className="p-1 text-slate-200 hover:text-[#1814F3] transition-colors rounded">
              <Pencil className="h-3.5 w-3.5" />
            </button>
          )}
          <button onClick={() => onDelete(task.id)} className="p-1 text-slate-200 hover:text-[#FF4B4A] transition-colors rounded">
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </Card>
  )
}
