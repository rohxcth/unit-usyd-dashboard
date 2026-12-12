'use client'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { Plus, CheckSquare, BookOpen, CalendarDays } from 'lucide-react'
import { PORTFOLIO_LABELS } from '@/types'
import type { Profile, Portfolio } from '@/types'

const PORTFOLIOS = Object.entries(PORTFOLIO_LABELS) as [Portfolio, string][]

type Modal = 'task' | 'event' | 'meeting' | null

export function QuickActions({ profile }: { profile: Profile }) {
  const router = useRouter()
  const supabase = createClient()
  const [open, setOpen] = useState<Modal>(null)
  const [members, setMembers] = useState<Pick<Profile, 'id' | 'full_name'>[]>([])
  const [saving, setSaving] = useState(false)

  const [taskForm, setTaskForm] = useState({ title: '', assigned_to: '', portfolio: '', due_date: '' })
  const [eventForm, setEventForm] = useState({ name: '', event_date: '', location: '' })
  const [meetingForm, setMeetingForm] = useState({ title: '', meeting_date: '', meeting_time: '', location: '', agenda: '' })

  useEffect(() => {
    supabase.from('profiles').select('id,full_name').eq('status', 'active').order('full_name')
      .then(({ data }) => { if (data) setMembers(data) })
  }, [])

  function close() { setOpen(null); setSaving(false) }

  async function submitTask(e: React.FormEvent) {
    e.preventDefault()
    if (!taskForm.title || !taskForm.assigned_to || !taskForm.portfolio) return
    setSaving(true)
    const res = await fetch('/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...taskForm, assigned_by: profile.id, status: 'not_started', due_date: taskForm.due_date || null }),
    })
    if (res.ok) { setTaskForm({ title: '', assigned_to: '', portfolio: '', due_date: '' }); close(); router.refresh() }
    setSaving(false)
  }

  async function submitEvent(e: React.FormEvent) {
    e.preventDefault()
    if (!eventForm.name || !eventForm.event_date) return
    setSaving(true)
    const res = await fetch('/api/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...eventForm, created_by: profile.id }),
    })
    if (res.ok) { setEventForm({ name: '', event_date: '', location: '' }); close(); router.refresh() }
    setSaving(false)
  }

  async function submitMeeting(e: React.FormEvent) {
    e.preventDefault()
    if (!meetingForm.title || !meetingForm.meeting_date) return
    setSaving(true)
    const res = await fetch('/api/meetings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...meetingForm, created_by: profile.id }),
    })
    if (res.ok) { setMeetingForm({ title: '', meeting_date: '', meeting_time: '', location: '', agenda: '' }); close(); router.refresh() }
    setSaving(false)
  }

  const btnClass = 'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-150 cursor-pointer border border-[#D0DDE8] text-[#0070A2] hover:border-[#0070A2] hover:bg-white'
  const btnStyle = { background: '#fff' }
  const btnHover = { background: '#EBF5FB', borderColor: '#0070A2' }

  return (
    <>
      <div className="flex items-center gap-2">
        {([
          { key: 'task', label: 'Task', icon: CheckSquare },
          { key: 'event', label: 'Event', icon: BookOpen },
          { key: 'meeting', label: 'Meeting', icon: CalendarDays },
        ] as { key: Modal; label: string; icon: React.ElementType }[]).map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setOpen(key)}
            className={btnClass}
            style={btnStyle}
            onMouseEnter={e => Object.assign((e.currentTarget as HTMLElement).style, btnHover)}
            onMouseLeave={e => Object.assign((e.currentTarget as HTMLElement).style, btnStyle)}
          >
            <Plus className="h-3 w-3" />
            <Icon className="h-3 w-3" />
            <span className="hidden sm:inline">{label}</span>
          </button>
        ))}
      </div>

      {/* New Task */}
      <Dialog open={open === 'task'} onOpenChange={(o) => !o && close()}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>New task</DialogTitle></DialogHeader>
          <form onSubmit={submitTask} className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Title *</label>
              <Input placeholder="e.g. Draft sponsor deck" value={taskForm.title} onChange={e => setTaskForm(p => ({ ...p, title: e.target.value }))} required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Portfolio *</label>
                <Select value={taskForm.portfolio} onValueChange={v => setTaskForm(p => ({ ...p, portfolio: v }))}>
                  <SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger>
                  <SelectContent>{PORTFOLIOS.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Due date</label>
                <Input type="date" value={taskForm.due_date} onChange={e => setTaskForm(p => ({ ...p, due_date: e.target.value }))} />
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Assign to *</label>
              <Select value={taskForm.assigned_to} onValueChange={v => setTaskForm(p => ({ ...p, assigned_to: v }))}>
                <SelectTrigger><SelectValue placeholder="Select member..." /></SelectTrigger>
                <SelectContent>{members.map(m => <SelectItem key={m.id} value={m.id}>{m.full_name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={close}>Cancel</Button>
              <Button type="submit" disabled={saving || !taskForm.title || !taskForm.portfolio || !taskForm.assigned_to}>{saving ? 'Creating...' : 'Create task'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* New Event */}
      <Dialog open={open === 'event'} onOpenChange={(o) => !o && close()}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>New event</DialogTitle></DialogHeader>
          <form onSubmit={submitEvent} className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Event name *</label>
              <Input placeholder="e.g. UNIT Networking Night" value={eventForm.name} onChange={e => setEventForm(p => ({ ...p, name: e.target.value }))} required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Date *</label>
                <Input type="date" value={eventForm.event_date} onChange={e => setEventForm(p => ({ ...p, event_date: e.target.value }))} required />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Location</label>
                <Input placeholder="e.g. Quad, USYD" value={eventForm.location} onChange={e => setEventForm(p => ({ ...p, location: e.target.value }))} />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={close}>Cancel</Button>
              <Button type="submit" disabled={saving || !eventForm.name || !eventForm.event_date}>{saving ? 'Creating...' : 'Create event'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* New Meeting */}
      <Dialog open={open === 'meeting'} onOpenChange={(o) => !o && close()}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>New meeting</DialogTitle></DialogHeader>
          <form onSubmit={submitMeeting} className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Title *</label>
              <Input placeholder="e.g. Weekly exec sync" value={meetingForm.title} onChange={e => setMeetingForm(p => ({ ...p, title: e.target.value }))} required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Date *</label>
                <Input type="date" value={meetingForm.meeting_date} onChange={e => setMeetingForm(p => ({ ...p, meeting_date: e.target.value }))} required />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Time</label>
                <Input type="time" value={meetingForm.meeting_time} onChange={e => setMeetingForm(p => ({ ...p, meeting_time: e.target.value }))} />
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Location</label>
              <Input placeholder="e.g. Zoom / Room 101" value={meetingForm.location} onChange={e => setMeetingForm(p => ({ ...p, location: e.target.value }))} />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Agenda</label>
              <Textarea placeholder="Key items to cover..." value={meetingForm.agenda} onChange={e => setMeetingForm(p => ({ ...p, agenda: e.target.value }))} rows={2} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={close}>Cancel</Button>
              <Button type="submit" disabled={saving || !meetingForm.title || !meetingForm.meeting_date}>{saving ? 'Creating...' : 'Create meeting'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
