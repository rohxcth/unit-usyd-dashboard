'use client'
import { useState, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Plus, ArrowLeft, MapPin, Calendar, CheckCircle2, Circle, ChevronDown, ChevronUp, Pencil, Trash2, AlertTriangle } from 'lucide-react'
import { cn, formatDate, getInitials, getRoleLabel, PORTFOLIO_COLORS, STATUS_CONFIG } from '@/lib/utils'
import { useRouter } from 'next/navigation'
import { PORTFOLIO_LABELS, BUCKET_LABELS, type Portfolio, type TaskStatus, type TemplateBucket, BUCKET_OFFSETS } from '@/types'
import type { Event, EventTask, Profile } from '@/types'
import Link from 'next/link'
import { format } from 'date-fns'

const BUCKETS = Object.entries(BUCKET_LABELS) as [TemplateBucket, string][]
const PORTFOLIOS = Object.entries(PORTFOLIO_LABELS) as [Portfolio, string][]

export function EventDetailClient({ event, initialTasks, members, currentProfile, canManage }: {
  event: Event; initialTasks: EventTask[]; members: Profile[]; currentProfile: Profile; canManage: boolean
}) {
  const supabase = createClient()
  const router = useRouter()
  const [eventData, setEventData] = useState({ name: event.name, event_date: event.event_date, event_time: event.event_time, location: event.location, description: event.description })
  const [tasks, setTasks] = useState<EventTask[]>(initialTasks)
  const [showAddTask, setShowAddTask] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [showEditEvent, setShowEditEvent] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [editEventSaving, setEditEventSaving] = useState(false)
  const [editEventForm, setEditEventForm] = useState({
    name: event.name,
    event_date: event.event_date,
    event_time: event.event_time ?? '',
    location: event.location ?? '',
    description: event.description ?? '',
  })
  const [creating, setCreating] = useState(false)
  const [collapsedBuckets, setCollapsedBuckets] = useState<Set<string>>(new Set())
  const [form, setForm] = useState({
    action_item: '', action_details: '', portfolio: '', assigned_to: '', deadline: ''
  })
  const [editingTask, setEditingTask] = useState<EventTask | null>(null)
  const [editTaskForm, setEditTaskForm] = useState({ action_item: '', action_details: '', deadline: '', portfolio: '' })

  // Group tasks by bucket (using deadline proximity to event date)
  const grouped = useMemo(() => {
    const bucketOrder = Object.keys(BUCKET_LABELS) as TemplateBucket[]
    const groups: Record<string, EventTask[]> = {}

    tasks.forEach((t) => {
      // Find which bucket this task belongs to based on deadline offset
      if (!t.deadline) {
        if (!groups['custom']) groups['custom'] = []
        groups['custom'].push(t)
        return
      }
      const eventMs = new Date(event.event_date).getTime()
      const deadlineMs = new Date(t.deadline).getTime()
      const diffDays = Math.round((deadlineMs - eventMs) / (1000 * 60 * 60 * 24))

      let bucket = 'custom'
      let closestDiff = Infinity
      bucketOrder.forEach((b) => {
        const offset = BUCKET_OFFSETS[b]
        if (Math.abs(diffDays - offset) < closestDiff) {
          closestDiff = Math.abs(diffDays - offset)
          bucket = b
        }
      })
      if (!groups[bucket]) groups[bucket] = []
      groups[bucket].push(t)
    })
    return groups
  }, [tasks, event.event_date])

  const totalTasks = tasks.length
  const completedTasks = tasks.filter((t) => t.status === 'completed').length
  const progress = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0

  async function updateTaskStatus(taskId: string, status: TaskStatus) {
    const res = await fetch('/api/events', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ taskId, status }),
    })
    if (res.ok) {
      setTasks((prev) => prev.map((t) => t.id === taskId ? { ...t, status } : t))
      router.refresh()
    }
  }

  async function updateTaskAssignee(taskId: string, assignedTo: string) {
    const res = await fetch('/api/events', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ taskId, assigned_to: assignedTo }),
    })
    if (res.ok) {
      const assignee = members.find((m) => m.id === assignedTo) ?? undefined
      setTasks((prev) => prev.map((t) => t.id === taskId ? { ...t, assigned_to: assignedTo, assignee } : t))
      router.refresh()
      await fetch('/api/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'event_task_assigned', eventTaskId: taskId }),
      })
    }
  }

  async function deleteTask(taskId: string) {
    if (!confirm('Delete this task?')) return
    const res = await fetch('/api/events', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ taskId }),
    })
    if (res.ok) {
      setTasks((prev) => prev.filter((t) => t.id !== taskId))
      router.refresh()
    }
  }

  async function saveTaskEdit(e: React.FormEvent) {
    e.preventDefault()
    if (!editingTask) return
    const { data } = await supabase.from('event_tasks')
      .update({
        action_item: editTaskForm.action_item,
        action_details: editTaskForm.action_details || null,
        deadline: editTaskForm.deadline || null,
        portfolio: editTaskForm.portfolio,
      })
      .eq('id', editingTask.id)
      .select('*, assignee:profiles!event_tasks_assigned_to_fkey(id,full_name,avatar_url,email,role)')
      .single()
    if (data) setTasks((prev) => prev.map((t) => t.id === editingTask.id ? (data as EventTask) : t))
    setEditingTask(null)
  }

  function openEditTask(task: EventTask) {
    setEditingTask(task)
    setEditTaskForm({
      action_item: task.action_item,
      action_details: task.action_details ?? '',
      deadline: task.deadline ?? '',
      portfolio: task.portfolio,
    })
  }

  async function addTask(e: React.FormEvent) {
    e.preventDefault()
    if (!form.action_item || !form.portfolio) return
    setCreating(true)
    const { data } = await supabase.from('event_tasks').insert({
      event_id: event.id,
      portfolio: form.portfolio,
      action_item: form.action_item,
      action_details: form.action_details || null,
      assigned_to: form.assigned_to || null,
      deadline: form.deadline || null,
      status: 'not_started',
    }).select('*, assignee:profiles!event_tasks_assigned_to_fkey(id,full_name,avatar_url,email,role)').single()
    if (data) {
      setTasks((prev) => [...prev, data as EventTask])
      setForm({ action_item: '', action_details: '', portfolio: '', assigned_to: '', deadline: '' })
      setShowAddTask(false)
      if (data.assigned_to) {
        await fetch('/api/notifications', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ type: 'event_task_assigned', eventTaskId: data.id }),
        })
      }
    }
    setCreating(false)
  }

  async function saveEventEdit(e: React.FormEvent) {
    e.preventDefault()
    setEditEventSaving(true)
    const res = await fetch('/api/events', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        eventId: event.id,
        name: editEventForm.name,
        event_date: editEventForm.event_date,
        event_time: editEventForm.event_time || null,
        location: editEventForm.location || null,
        description: editEventForm.description || null,
      }),
    })
    if (res.ok) {
      setEventData({
        name: editEventForm.name,
        event_date: editEventForm.event_date,
        event_time: editEventForm.event_time || null,
        location: editEventForm.location || null,
        description: editEventForm.description || null,
      })
      setShowEditEvent(false)
      router.refresh()
    }
    setEditEventSaving(false)
  }

  async function deleteEvent() {
    setDeleting(true)
    const res = await fetch('/api/events', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ eventId: event.id }),
    })
    if (res.ok) {
      router.refresh()
      router.push('/events')
    } else {
      setDeleting(false)
    }
  }

  const toggleBucket = (bucket: string) => {
    setCollapsedBuckets((prev) => {
      const next = new Set(prev)
      if (next.has(bucket)) next.delete(bucket)
      else next.add(bucket)
      return next
    })
  }

  const orderedBuckets = [
    ...Object.keys(BUCKET_LABELS),
    ...(grouped['custom'] ? ['custom'] : []),
  ].filter((b) => grouped[b]?.length)

  return (
    <div className="space-y-6">
      {/* Back */}
      <Link href="/events" className="inline-flex items-center gap-2 text-sm text-[#718EBF] hover:text-[#343C6A] transition-colors">
        <ArrowLeft className="h-4 w-4" /> All events
      </Link>

      {/* Event header */}
      <div className="bg-gradient-to-br from-[#4D7EF7] to-[#93B5FC] rounded-2xl p-6 text-white">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold mb-2">{eventData.name}</h1>
            <div className="flex flex-wrap items-center gap-4 text-blue-100 text-sm">
              <span className="flex items-center gap-1.5">
                <Calendar className="h-4 w-4" />
                {formatDate(eventData.event_date)}
                {eventData.event_time && ` · ${eventData.event_time}`}
              </span>
              {eventData.location && (
                <span className="flex items-center gap-1.5">
                  <MapPin className="h-4 w-4" />
                  {eventData.location}
                </span>
              )}
            </div>
          </div>
          {canManage && (
            <div className="flex items-center gap-2">
              <Button onClick={() => setShowAddTask(true)} variant="secondary" className="bg-white/20 border-white/30 text-white hover:bg-white/30 gap-2">
                <Plus className="h-4 w-4" /> Add task
              </Button>
              <Button onClick={() => setShowEditEvent(true)} variant="secondary" className="bg-white/20 border-white/30 text-white hover:bg-white/30">
                <Pencil className="h-4 w-4" />
              </Button>
              <Button onClick={() => setShowDeleteConfirm(true)} variant="secondary" className="bg-white/10 border-white/20 text-white/80 hover:bg-red-500/80 hover:border-red-400">
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>

        {/* Progress bar */}
        <div className="mt-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-blue-100">Overall progress</span>
            <span className="text-sm font-semibold">{completedTasks}/{totalTasks} tasks · {progress}%</span>
          </div>
          <div className="h-2 bg-white/20 rounded-full overflow-hidden">
            <div className="h-full bg-white rounded-full transition-all" style={{ width: `${progress}%` }} />
          </div>
        </div>
      </div>

      {/* Task table by bucket */}
      <div className="space-y-4">
        {orderedBuckets.map((bucket) => {
          const bucketTasks = grouped[bucket] ?? []
          const bucketLabel = bucket === 'custom' ? 'Custom tasks' : BUCKET_LABELS[bucket as TemplateBucket]
          const isCollapsed = collapsedBuckets.has(bucket)
          const bucketDone = bucketTasks.filter((t) => t.status === 'completed').length

          return (
            <Card key={bucket}>
              <button
                className="w-full flex items-center justify-between p-4 text-left"
                onClick={() => toggleBucket(bucket)}
              >
                <div className="flex items-center gap-3">
                  <span className="text-sm font-semibold text-[#343C6A]">{bucketLabel}</span>
                  <span className="text-xs text-slate-400">{bucketDone}/{bucketTasks.length}</span>
                  {bucketDone === bucketTasks.length && bucketTasks.length > 0 && (
                    <span className="text-xs bg-[#DCF5F1] text-[#16DBAA] px-2 py-0.5 rounded-full font-medium">Complete</span>
                  )}
                </div>
                {isCollapsed ? <ChevronDown className="h-4 w-4 text-slate-400" /> : <ChevronUp className="h-4 w-4 text-slate-400" />}
              </button>

              {!isCollapsed && (
                <CardContent className="pt-0 px-0">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-t border-slate-50">
                          <th className="text-left text-xs font-semibold text-slate-400 uppercase tracking-wider px-4 py-2 w-8"></th>
                          <th className="text-left text-xs font-semibold text-slate-400 uppercase tracking-wider px-4 py-2">Task</th>
                          <th className="text-left text-xs font-semibold text-slate-400 uppercase tracking-wider px-4 py-2 hidden md:table-cell">Portfolio</th>
                          <th className="text-left text-xs font-semibold text-slate-400 uppercase tracking-wider px-4 py-2 hidden lg:table-cell">Deadline</th>
                          <th className="text-left text-xs font-semibold text-slate-400 uppercase tracking-wider px-4 py-2">Assigned to</th>
                          <th className="text-left text-xs font-semibold text-slate-400 uppercase tracking-wider px-4 py-2">Status</th>
                          {canManage && <th className="px-4 py-2 w-16"></th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-50">
                        {bucketTasks.map((task) => {
                          const portColors = PORTFOLIO_COLORS[task.portfolio as Portfolio]
                          const statusCfg = STATUS_CONFIG[task.status]
                          const done = task.status === 'completed'
                          const canEdit = canManage || task.assigned_to === currentProfile.id

                          return (
                            <tr key={task.id} className={cn('hover:bg-[#F5F7FA]/50 transition-colors', done && 'opacity-60')}>
                              <td className="px-4 py-3">
                                {canEdit ? (
                                  <button
                                    onClick={() => updateTaskStatus(task.id, done ? 'not_started' : 'completed')}
                                    className="text-slate-300 hover:text-[#0070A2] transition-colors"
                                  >
                                    {done ? <CheckCircle2 className="h-4 w-4 text-[#16DBAA]" /> : <Circle className="h-4 w-4" />}
                                  </button>
                                ) : (
                                  done ? <CheckCircle2 className="h-4 w-4 text-[#16DBAA]" /> : <Circle className="h-4 w-4 text-slate-200" />
                                )}
                              </td>
                              <td className="px-4 py-3">
                                <div className={cn('font-medium text-[#343C6A]', done && 'line-through text-slate-400')}>{task.action_item}</div>
                                {task.action_details && <div className="text-xs text-[#718EBF] mt-0.5 line-clamp-2">{task.action_details}</div>}
                              </td>
                              <td className="px-4 py-3 hidden md:table-cell">
                                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${portColors.bg} ${portColors.text}`}>
                                  {PORTFOLIO_LABELS[task.portfolio]}
                                </span>
                              </td>
                              <td className="px-4 py-3 hidden lg:table-cell text-xs text-[#718EBF]">
                                {task.deadline ? formatDate(task.deadline) : 'None'}
                              </td>
                              <td className="px-4 py-3">
                                {canManage ? (
                                  <Select
                                    value={task.assigned_to ?? ''}
                                    onValueChange={(v) => updateTaskAssignee(task.id, v)}
                                  >
                                    <SelectTrigger className="h-7 text-xs w-36 border-0 bg-[#F5F7FA] hover:bg-[#E8F4FB]">
                                      <SelectValue placeholder="Assign..." />
                                    </SelectTrigger>
                                    <SelectContent>
                                      {members.map((m) => (
                                        <SelectItem key={m.id} value={m.id}>
                                          <span className="flex items-center gap-2">
                                            <span>{m.full_name}</span>
                                          </span>
                                        </SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                ) : task.assignee ? (
                                  <div className="flex items-center gap-1.5">
                                    <Avatar className="h-5 w-5">
                                      <AvatarImage src={task.assignee.avatar_url ?? undefined} />
                                      <AvatarFallback className="text-xs">{getInitials(task.assignee.full_name)}</AvatarFallback>
                                    </Avatar>
                                    <span className="text-xs text-[#343C6A]">{task.assignee.full_name}</span>
                                  </div>
                                ) : <span className="text-xs text-slate-300">Unassigned</span>}
                              </td>
                              <td className="px-4 py-3">
                                {canEdit ? (
                                  <Select value={done ? 'completed' : 'not_started'} onValueChange={(v) => updateTaskStatus(task.id, v as TaskStatus)}>
                                    <SelectTrigger className={`h-7 text-xs w-32 border-0 ${statusCfg.bg}`}>
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="not_started">To do</SelectItem>
                                      <SelectItem value="in_progress">In progress</SelectItem>
                                      <SelectItem value="waiting">Waiting on someone</SelectItem>
                                      <SelectItem value="completed">Done</SelectItem>
                                    </SelectContent>
                                  </Select>
                                ) : (
                                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusCfg.bg} ${statusCfg.text}`}>
                                    {statusCfg.label}
                                  </span>
                                )}
                              </td>
                              {canManage && (
                                <td className="px-4 py-3">
                                  <div className="flex items-center gap-1">
                                    <button onClick={() => openEditTask(task)} className="p-1 text-slate-300 hover:text-[#0070A2] transition-colors rounded">
                                      <Pencil className="h-3.5 w-3.5" />
                                    </button>
                                    <button onClick={() => deleteTask(task.id)} className="p-1 text-slate-300 hover:text-red-500 transition-colors rounded">
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                </td>
                              )}
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              )}
            </Card>
          )
        })}
      </div>

      {/* Edit task dialog */}
      <Dialog open={!!editingTask} onOpenChange={() => setEditingTask(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit task</DialogTitle>
          </DialogHeader>
          <form onSubmit={saveTaskEdit} className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Task *</label>
              <Input value={editTaskForm.action_item} onChange={(e) => setEditTaskForm((p) => ({ ...p, action_item: e.target.value }))} required />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Details</label>
              <Textarea value={editTaskForm.action_details} onChange={(e) => setEditTaskForm((p) => ({ ...p, action_details: e.target.value }))} rows={2} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Portfolio *</label>
                <Select value={editTaskForm.portfolio} onValueChange={(v) => setEditTaskForm((p) => ({ ...p, portfolio: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {PORTFOLIOS.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Deadline</label>
                <Input type="date" value={editTaskForm.deadline} onChange={(e) => setEditTaskForm((p) => ({ ...p, deadline: e.target.value }))} />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditingTask(null)}>Cancel</Button>
              <Button type="submit" disabled={!editTaskForm.action_item || !editTaskForm.portfolio}>Save changes</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add custom task dialog */}
      <Dialog open={showAddTask} onOpenChange={setShowAddTask}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add task to event</DialogTitle>
          </DialogHeader>
          <form onSubmit={addTask} className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Task *</label>
              <Input placeholder="e.g. Book venue AV equipment" value={form.action_item} onChange={(e) => setForm((p) => ({ ...p, action_item: e.target.value }))} required />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Details</label>
              <Textarea placeholder="Additional context..." value={form.action_details} onChange={(e) => setForm((p) => ({ ...p, action_details: e.target.value }))} rows={2} />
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
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Deadline</label>
                <Input type="date" value={form.deadline} onChange={(e) => setForm((p) => ({ ...p, deadline: e.target.value }))} />
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Assign to</label>
              <Select value={form.assigned_to} onValueChange={(v) => setForm((p) => ({ ...p, assigned_to: v }))}>
                <SelectTrigger><SelectValue placeholder="Select member..." /></SelectTrigger>
                <SelectContent>
                  {members.map((m) => <SelectItem key={m.id} value={m.id}>{m.full_name} ({getRoleLabel(m.role)})</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowAddTask(false)}>Cancel</Button>
              <Button type="submit" disabled={creating || !form.action_item || !form.portfolio}>
                {creating ? 'Adding...' : 'Add task'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit event dialog */}
      <Dialog open={showEditEvent} onOpenChange={setShowEditEvent}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Edit event</DialogTitle></DialogHeader>
          <form onSubmit={saveEventEdit} className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Event name *</label>
              <Input value={editEventForm.name} onChange={(e) => setEditEventForm((p) => ({ ...p, name: e.target.value }))} required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Date *</label>
                <Input type="date" value={editEventForm.event_date} onChange={(e) => setEditEventForm((p) => ({ ...p, event_date: e.target.value }))} required />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Time</label>
                <Input type="time" value={editEventForm.event_time} onChange={(e) => setEditEventForm((p) => ({ ...p, event_time: e.target.value }))} />
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Location</label>
              <Input value={editEventForm.location} onChange={(e) => setEditEventForm((p) => ({ ...p, location: e.target.value }))} />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Description</label>
              <Input value={editEventForm.description} onChange={(e) => setEditEventForm((p) => ({ ...p, description: e.target.value }))} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowEditEvent(false)}>Cancel</Button>
              <Button type="submit" disabled={editEventSaving || !editEventForm.name || !editEventForm.event_date}>
                {editEventSaving ? 'Saving...' : 'Save changes'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete event confirmation */}
      <Dialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <div className="flex items-center gap-3 mb-1">
              <div className="h-10 w-10 rounded-full bg-[#FFE0EB] flex items-center justify-center flex-shrink-0">
                <AlertTriangle className="h-5 w-5 text-[#FF4B4A]" />
              </div>
              <DialogTitle>Delete event?</DialogTitle>
            </div>
          </DialogHeader>
          <p className="text-sm text-[#718EBF]">
            This will permanently delete <strong className="text-[#343C6A]">{event.name}</strong> and all its tasks. This cannot be undone.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDeleteConfirm(false)}>Cancel</Button>
            <Button
              disabled={deleting}
              onClick={deleteEvent}
              className="bg-[#FF4B4A] hover:bg-red-600 text-white"
            >
              {deleting ? 'Deleting...' : 'Delete event'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
