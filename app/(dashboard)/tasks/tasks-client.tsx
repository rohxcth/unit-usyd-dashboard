'use client'
import { useState, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Plus, Search, Clock, Trash2 } from 'lucide-react'
import { cn, formatDate, getInitials, getRoleLabel, PORTFOLIO_COLORS, STATUS_CONFIG } from '@/lib/utils'
import { PORTFOLIO_LABELS, ROLE_LABELS, isCore } from '@/types'
import type { Task, Profile, Portfolio, TaskStatus } from '@/types'

const PORTFOLIOS = Object.entries(PORTFOLIO_LABELS) as [Portfolio, string][]
const STATUSES: [TaskStatus, { label: string; bg: string; text: string }][] = [
  ['not_started', { label: 'Outstanding', bg: 'bg-[#F5F7FA]', text: 'text-[#718EBF]' }],
  ['completed', { label: 'Completed', bg: 'bg-[#DCF5F1]', text: 'text-[#16DBAA]' }],
]

export function TasksClient({ initialTasks, members, currentProfile, canAssign }: {
  initialTasks: Task[]
  members: Profile[]
  currentProfile: Profile
  canAssign: boolean
}) {
  const supabase = createClient()
  const [tasks, setTasks] = useState<Task[]>(initialTasks)
  const [search, setSearch] = useState('')
  const [filterStatus, setFilterStatus] = useState<string>('all')
  const [filterPortfolio, setFilterPortfolio] = useState<string>('all')
  const [showCreate, setShowCreate] = useState(false)
  const [creating, setCreating] = useState(false)

  // Form state
  const [form, setForm] = useState({ title: '', notes: '', assigned_to: '', portfolio: '', due_date: '' })

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (search && !t.title.toLowerCase().includes(search.toLowerCase())) return false
      if (filterStatus !== 'all' && t.status !== filterStatus) return false
      if (filterPortfolio !== 'all' && t.portfolio !== filterPortfolio) return false
      return true
    })
  }, [tasks, search, filterStatus, filterPortfolio])

  const grouped = useMemo(() => {
    const g: Record<string, Task[]> = { not_started: [], completed: [] }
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
    }).select(`*, assignee:profiles!tasks_assigned_to_fkey(id,full_name,avatar_url,email,role), assigner:profiles!tasks_assigned_by_fkey(id,full_name,avatar_url)`).single()

    if (!error && data) {
      setTasks((prev) => [data as Task, ...prev])
      setForm({ title: '', notes: '', assigned_to: '', portfolio: '', due_date: '' })
      setShowCreate(false)
      // Notify via API
      await fetch('/api/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'task_assigned', taskId: data.id }),
      })
    }
    setCreating(false)
  }

  async function updateStatus(taskId: string, status: TaskStatus) {
    const { data } = await supabase.from('tasks').update({ status }).eq('id', taskId)
      .select(`*, assignee:profiles!tasks_assigned_to_fkey(id,full_name,avatar_url,email,role), assigner:profiles!tasks_assigned_by_fkey(id,full_name,avatar_url)`).single()
    if (data) setTasks((prev) => prev.map((t) => t.id === taskId ? (data as Task) : t))
  }

  async function deleteTask(taskId: string) {
    await supabase.from('tasks').delete().eq('id', taskId)
    setTasks((prev) => prev.filter((t) => t.id !== taskId))
  }

  const canEditTask = (task: Task) =>
    isCore(currentProfile.role) ||
    task.assigned_to === currentProfile.id ||
    task.assigned_by === currentProfile.id

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#343C6A]">Tasks</h1>
          <p className="text-sm text-[#718EBF] mt-0.5">{tasks.length} total</p>
        </div>
        {canAssign && (
          <Button onClick={() => setShowCreate(true)} className="gap-2">
            <Plus className="h-4 w-4" /> New task
          </Button>
        )}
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
        {isCore(currentProfile.role) && (
          <Select value={filterPortfolio} onValueChange={setFilterPortfolio}>
            <SelectTrigger className="w-40"><SelectValue placeholder="Portfolio" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All portfolios</SelectItem>
              {PORTFOLIOS.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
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
                    canEdit={canEditTask(task)}
                    onStatusChange={updateStatus}
                    onDelete={deleteTask}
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

function TaskCard({ task, canEdit, onStatusChange, onDelete }: {
  task: Task; canEdit: boolean
  onStatusChange: (id: string, status: TaskStatus) => void
  onDelete: (id: string) => void
}) {
  const portColors = PORTFOLIO_COLORS[task.portfolio as Portfolio]
  const statusCfg = STATUS_CONFIG[task.status]
  const done = task.status === 'completed'

  return (
    <Card className="p-4 hover:shadow-md transition-shadow">
      <div className="flex items-start gap-2 mb-3">
        <div className="min-w-0 flex-1">
          <p className={cn('text-sm font-medium text-[#343C6A]', done && 'line-through text-slate-400')}>{task.title}</p>
          {task.notes && <p className="text-xs text-[#718EBF] mt-1 line-clamp-2">{task.notes}</p>}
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
          {canEdit ? (
            <Select value={task.status} onValueChange={(v) => onStatusChange(task.id, v as TaskStatus)}>
              <SelectTrigger className={`h-6 text-xs border-0 px-2 w-auto ${statusCfg.bg} ${statusCfg.text}`}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="not_started">Outstanding</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
              </SelectContent>
            </Select>
          ) : (
            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusCfg.bg} ${statusCfg.text}`}>
              {statusCfg.label}
            </span>
          )}
          {canEdit && (
            <button onClick={() => onDelete(task.id)} className="p-1 text-slate-200 hover:text-[#FF4B4A] transition-colors rounded">
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </Card>
  )
}
