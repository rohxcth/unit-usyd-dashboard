'use client'
import { useState, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Plus, ChevronLeft, ChevronRight, ExternalLink } from 'lucide-react'
import { cn } from '@/lib/utils'
import { format, startOfMonth, endOfMonth, eachDayOfInterval, startOfWeek, endOfWeek, isSameMonth, isSameDay, isToday, addMonths, subMonths } from 'date-fns'
import type { CalendarEvent, Profile } from '@/types'

const KIND_CONFIG = {
  key: { label: 'Key date', color: 'bg-[#004D6F]', dot: 'bg-[#004D6F]', text: 'text-white' },
  usyd: { label: 'USYD event', color: 'bg-violet-500', dot: 'bg-violet-500', text: 'text-white' },
  national: { label: 'National chapter', color: 'bg-emerald-500', dot: 'bg-emerald-500', text: 'text-white' },
  meeting: { label: 'Meeting', color: 'bg-amber-400', dot: 'bg-amber-400', text: 'text-white' },
}

export function CalendarClient({ initialCalEvents, meetings, events, currentProfile }: {
  initialCalEvents: CalendarEvent[]
  meetings: { id: string; title: string; meeting_date: string; meeting_time: string | null; location: string | null }[]
  events: { id: string; name: string; event_date: string; location: string | null }[]
  currentProfile: Profile
}) {
  const supabase = createClient()
  const [calEvents, setCalEvents] = useState<CalendarEvent[]>(initialCalEvents)
  const [currentMonth, setCurrentMonth] = useState(new Date())
  const [selectedDay, setSelectedDay] = useState<Date | null>(new Date())
  const [showAdd, setShowAdd] = useState(false)
  const [adding, setAdding] = useState(false)
  const [form, setForm] = useState({ title: '', event_date: '', event_time: '', kind: 'key', description: '' })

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
    return [...cal, ...meet, ...ev]
  }, [calEvents, meetings, events])

  const calDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(currentMonth), { weekStartsOn: 1 })
    const end = endOfWeek(endOfMonth(currentMonth), { weekStartsOn: 1 })
    return eachDayOfInterval({ start, end })
  }, [currentMonth])

  const eventsOnDay = (day: Date) =>
    allEvents.filter((e) => isSameDay(new Date(e.event_date), day))

  const selectedDayEvents = selectedDay ? eventsOnDay(selectedDay) : []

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
          <h1 className="text-2xl font-bold text-[#0d1f2a]">Calendar</h1>
          <p className="text-sm text-[#4f6b7b] mt-0.5">Internal exec calendar</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => window.open('/api/google-calendar/connect', '_blank')} className="gap-2 text-xs">
            <ExternalLink className="h-3.5 w-3.5" /> Sync Google Calendar
          </Button>
          <Button onClick={() => setShowAdd(true)} className="gap-2">
            <Plus className="h-4 w-4" /> Add event
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Calendar grid */}
        <div className="lg:col-span-2">
          <Card>
            <CardContent className="p-4">
              {/* Month nav */}
              <div className="flex items-center justify-between mb-4">
                <button onClick={() => setCurrentMonth(subMonths(currentMonth, 1))} className="p-1.5 rounded-lg hover:bg-slate-100 transition-colors">
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <h2 className="font-semibold text-[#0d1f2a]">{format(currentMonth, 'MMMM yyyy')}</h2>
                <button onClick={() => setCurrentMonth(addMonths(currentMonth, 1))} className="p-1.5 rounded-lg hover:bg-slate-100 transition-colors">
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
                        'bg-white p-1.5 min-h-[80px] text-left transition-colors flex flex-col',
                        !inMonth && 'opacity-30',
                        selected && 'bg-blue-50',
                        'hover:bg-slate-50'
                      )}
                    >
                      <span className={cn(
                        'inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium mb-1',
                        today && 'bg-[#004D6F] text-white',
                        !today && 'text-[#4f6b7b]'
                      )}>
                        {format(day, 'd')}
                      </span>
                      <div className="flex flex-col gap-0.5">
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
                    </button>
                  )
                })}
              </div>

              {/* Legend */}
              <div className="flex flex-wrap gap-3 mt-4">
                {Object.entries(KIND_CONFIG).map(([k, v]) => (
                  <div key={k} className="flex items-center gap-1.5 text-xs text-[#4f6b7b]">
                    <span className={`h-2.5 w-2.5 rounded-sm ${v.dot}`} />
                    {v.label}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Selected day panel */}
        <div>
          <Card>
            <CardContent className="p-4">
              <h3 className="font-semibold text-[#0d1f2a] mb-3">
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
                        <div>
                          <div className="text-sm font-medium text-[#0d1f2a]">{e.title}</div>
                          {e.event_time && <div className="text-xs text-[#4f6b7b] mt-0.5">{e.event_time}</div>}
                          {e.description && <div className="text-xs text-[#4f6b7b]">{e.description}</div>}
                          <div className="text-xs text-slate-400 mt-1">{cfg.label}</div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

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
