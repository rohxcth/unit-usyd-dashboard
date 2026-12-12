'use client'
import { useState, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Plus, ChevronLeft, ChevronRight, Trash2, AlertTriangle } from 'lucide-react'
import { cn } from '@/lib/utils'
import { format, startOfMonth, endOfMonth, eachDayOfInterval, startOfWeek, endOfWeek, isSameMonth, isSameDay, isToday, addMonths, subMonths } from 'date-fns'
import type { CalendarEvent, Profile } from '@/types'

const KIND_CONFIG = {
  key: { label: 'Key date', color: 'bg-[#0070A2]', dot: 'bg-[#0070A2]', text: 'text-white' },
  usyd: { label: 'USYD event', color: 'bg-[#FF4B4A]', dot: 'bg-[#FF4B4A]', text: 'text-white' },
  national: { label: 'National chapter', color: 'bg-[#16DBAA]', dot: 'bg-[#16DBAA]', text: 'text-white' },
  meeting: { label: 'Meeting', color: 'bg-[#FFBB38]', dot: 'bg-[#FFBB38]', text: 'text-white' },
  task: { label: 'My task', color: 'bg-[#718EBF]', dot: 'bg-[#718EBF]', text: 'text-white' },
  event_task: { label: 'Event task', color: 'bg-[#9B8FD4]', dot: 'bg-[#9B8FD4]', text: 'text-white' },
}

export function CalendarClient({ initialCalEvents, meetings, events, userTasks, userEventTasks, currentProfile }: {
  initialCalEvents: CalendarEvent[]
  meetings: { id: string; title: string; meeting_date: string; meeting_time: string | null; location: string | null }[]
  events: { id: string; name: string; event_date: string; location: string | null }[]
  userTasks: { id: string; title: string; due_date: string; status: string; portfolio: string }[]
  userEventTasks: { id: string; action_item: string; deadline: string; status: string; portfolio: string; event: { id: string; name: string } | null }[]
  currentProfile: Profile
}) {
  const supabase = createClient()
  const [calEvents, setCalEvents] = useState<CalendarEvent[]>(initialCalEvents)
  const [currentMonth, setCurrentMonth] = useState(new Date())
  const [selectedDay, setSelectedDay] = useState<Date | null>(new Date())
  const [showAdd, setShowAdd] = useState(false)
  const [adding, setAdding] = useState(false)
  const [form, setForm] = useState({ title: '', event_date: '', event_time: '', kind: 'key', description: '' })
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null)

  // Combine all event sources for display
  const allEvents = useMemo(() => {
    const cal = calEvents.map((e) => ({ ...e, _type: 'cal' as const }))
    const meet = meetings.map((m) => ({
      id: m.id, title: m.title, event_date: m.meeting_date, event_time: m.meeting_time,
      kind: 'meeting' as const, description: m.location, _type: 'meeting' as const,
      created_by: null, google_event_id: null, created_at: '',
    }))
    const ev = events.map((e) => ({
      id: e.id, title: e.name, event_date: e.event_date, event_time: null,
      kind: 'key' as const, description: e.location, _type: 'event' as const,
      created_by: null, google_event_id: null, created_at: '',
    }))
    const tasks = userTasks.map((t) => ({
      id: t.id, title: t.title, event_date: t.due_date, event_time: null,
      kind: 'task' as const, description: t.portfolio, _type: 'task' as const,
      created_by: null, google_event_id: null, created_at: '',
    }))
    const etasks = userEventTasks.map((t) => ({
      id: t.id, title: t.action_item, event_date: t.deadline, event_time: null,
      kind: 'event_task' as const, description: t.event?.name ?? null, _type: 'event_task' as const,
      created_by: null, google_event_id: null, created_at: '',
    }))
    return [...cal, ...meet, ...ev, ...tasks, ...etasks]
  }, [calEvents, meetings, events, userTasks, userEventTasks])

  const calDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(currentMonth), { weekStartsOn: 1 })
    const end = endOfWeek(endOfMonth(currentMonth), { weekStartsOn: 1 })
    return eachDayOfInterval({ start, end })
  }, [currentMonth])

  const eventsOnDay = (day: Date) =>
    allEvents.filter((e) => isSameDay(new Date(e.event_date), day))

  const selectedDayEvents = selectedDay ? eventsOnDay(selectedDay) : []

  async function deleteCalEvent(id: string) {
    const res = await fetch('/api/calendar-events', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    })
    if (res.ok) {
      setCalEvents((prev) => prev.filter((e) => e.id !== id))
    }
    setDeleteTarget(null)
  }

  async function addEvent(e: React.FormEvent) {
    e.preventDefault()
    if (!form.title || !form.event_date) return
    setAdding(true)
    const { data } = await supabase.from('calendar_events').insert({
      title: form.title,
      event_date: form.event_date,
      event_time: form.event_time || null,
      kind: form.kind,
      description: form.description || null,
      created_by: currentProfile.id,
    }).select().single()
    if (data) {
      setCalEvents((prev) => [...prev, data as CalendarEvent])
      setForm({ title: '', event_date: '', event_time: '', kind: 'key', description: '' })
      setShowAdd(false)
    }
    setAdding(false)
  }

  const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#343C6A]">Calendar</h1>
          <p className="text-sm text-[#718EBF] mt-0.5">Internal exec calendar</p>
        </div>
        <Button onClick={() => setShowAdd(true)} className="gap-2">
          <Plus className="h-4 w-4" /> Add event
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Calendar grid */}
        <div className="lg:col-span-2">
          <Card>
            <CardContent className="p-4">
              {/* Month nav */}
              <div className="flex items-center justify-between mb-4">
                <button onClick={() => setCurrentMonth(subMonths(currentMonth, 1))} className="p-1.5 rounded-lg hover:bg-[#F5F7FA] transition-colors">
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <h2 className="font-semibold text-[#343C6A]">{format(currentMonth, 'MMMM yyyy')}</h2>
                <button onClick={() => setCurrentMonth(addMonths(currentMonth, 1))} className="p-1.5 rounded-lg hover:bg-[#F5F7FA] transition-colors">
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              {/* DOW headers */}
              <div className="grid grid-cols-7 mb-2">
                {DOW.map((d) => (
                  <div key={d} className="text-center text-xs font-semibold text-slate-400 py-1">{d}</div>
                ))}
              </div>

              {/* Days */}
              <div className="grid grid-cols-7 gap-px bg-slate-100 rounded-xl overflow-hidden">
                {calDays.map((day) => {
                  const dayEvents = eventsOnDay(day)
                  const inMonth = isSameMonth(day, currentMonth)
                  const today = isToday(day)
                  const selected = selectedDay && isSameDay(day, selectedDay)

                  return (
                    <button
                      key={day.toISOString()}
                      onClick={() => setSelectedDay(day)}
                      className={cn(
                        'bg-white p-1 sm:p-1.5 min-h-[44px] sm:min-h-[80px] text-left transition-colors flex flex-col',
                        !inMonth && 'opacity-30',
                        selected && 'bg-[#E8F4FB]',
                        'hover:bg-[#F5F7FA]'
                      )}
                    >
                      <span className={cn(
                        'inline-flex h-5 w-5 sm:h-6 sm:w-6 items-center justify-center rounded-full text-xs font-medium mb-0.5 sm:mb-1',
                        today && 'bg-[#0070A2] text-white',
                        !today && 'text-[#718EBF]'
                      )}>
                        {format(day, 'd')}
                      </span>
                      {/* Desktop: show event label pills */}
                      <div className="hidden sm:flex flex-col gap-0.5">
                        {dayEvents.slice(0, 2).map((e) => {
                          const cfg = KIND_CONFIG[e.kind as keyof typeof KIND_CONFIG]
                          return (
                            <div key={e.id} className={`text-xs px-1 py-0.5 rounded truncate ${cfg.color} ${cfg.text}`}>
                              {e.title}
                            </div>
                          )
                        })}
                        {dayEvents.length > 2 && (
                          <div className="text-xs text-slate-400 pl-1">+{dayEvents.length - 2}</div>
                        )}
                      </div>
                      {/* Mobile: show dots only */}
                      {dayEvents.length > 0 && (
                        <div className="flex sm:hidden gap-0.5 flex-wrap mt-0.5">
                          {dayEvents.slice(0, 3).map((e) => {
                            const cfg = KIND_CONFIG[e.kind as keyof typeof KIND_CONFIG]
                            return <span key={e.id} className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
                          })}
                        </div>
                      )}
                    </button>
                  )
                })}
              </div>

            </CardContent>
          </Card>
        </div>

        {/* Selected day panel */}
        <div>
          <Card>
            <CardContent className="p-4">
              <h3 className="font-semibold text-[#343C6A] mb-3">
                {selectedDay ? format(selectedDay, 'EEEE, d MMMM') : 'Select a day'}
              </h3>
              {selectedDayEvents.length === 0 ? (
                <p className="text-sm text-slate-300 text-center py-8">Nothing scheduled</p>
              ) : (
                <div className="space-y-2">
                  {selectedDayEvents.map((e) => {
                    const cfg = KIND_CONFIG[e.kind as keyof typeof KIND_CONFIG]
                    return (
                      <div key={e.id} className="flex items-start gap-3 p-3 rounded-xl bg-slate-50">
                        <span className={`mt-0.5 h-2.5 w-2.5 rounded-full flex-shrink-0 ${cfg.dot}`} />
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium text-[#343C6A]">{e.title}</div>
                          {e.event_time && <div className="text-xs text-[#718EBF] mt-0.5">{e.event_time}</div>}
                          {e.description && <div className="text-xs text-[#718EBF]">{e.description}</div>}
                          <div className="text-xs text-slate-400 mt-1">{cfg.label}</div>
                        </div>
                        {e._type === 'cal' && (
                          <button
                            onClick={() => setDeleteTarget(e.id)}
                            className="p-1 text-slate-200 hover:text-[#FF4B4A] transition-colors rounded flex-shrink-0"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <div className="flex items-center gap-3 mb-1">
              <div className="rounded-full bg-[#FFE0EB] p-2">
                <AlertTriangle className="h-5 w-5 text-[#FF4B4A]" />
              </div>
              <DialogTitle>Delete event?</DialogTitle>
            </div>
          </DialogHeader>
          <p className="text-sm text-[#718EBF]">This calendar event will be permanently deleted.</p>
          <DialogFooter className="mt-2">
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button
              className="bg-[#FF4B4A] hover:bg-[#e63e3d] text-white"
              onClick={() => deleteTarget && deleteCalEvent(deleteTarget)}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showAdd} onOpenChange={setShowAdd}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Add calendar event</DialogTitle></DialogHeader>
          <form onSubmit={addEvent} className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Title *</label>
              <Input placeholder="e.g. AGM deadline" value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Date *</label>
                <Input type="date" value={form.event_date} onChange={(e) => setForm((p) => ({ ...p, event_date: e.target.value }))} required />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Time</label>
                <Input type="time" value={form.event_time} onChange={(e) => setForm((p) => ({ ...p, event_time: e.target.value }))} />
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Type</label>
              <Select value={form.kind} onValueChange={(v) => setForm((p) => ({ ...p, kind: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="key">Key date</SelectItem>
                  <SelectItem value="usyd">USYD event</SelectItem>
                  <SelectItem value="national">National chapter event</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Notes</label>
              <Input placeholder="Optional notes" value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowAdd(false)}>Cancel</Button>
              <Button type="submit" disabled={adding || !form.title || !form.event_date}>{adding ? 'Adding...' : 'Add event'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
