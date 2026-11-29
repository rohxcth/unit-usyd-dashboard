'use client'
import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Plus, MapPin, Calendar, ArrowRight, Search } from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { formatDate, getInitials, STATUS_CONFIG } from '@/lib/utils'
import type { Event, EventTask, Profile } from '@/types'
import Link from 'next/link'
import { format, isPast } from 'date-fns'

export function EventsClient({ initialEvents, members, currentProfile, canManage }: {
  initialEvents: Event[]; members: Profile[]; currentProfile: Profile; canManage: boolean
}) {
  const supabase = createClient()
  const [events, setEvents] = useState<Event[]>(initialEvents)
  const [search, setSearch] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState({ name: '', event_date: '', event_time: '', location: '', description: '' })

  const filtered = events.filter((e) =>
    !search || e.name.toLowerCase().includes(search.toLowerCase()) ||
    (e.location ?? '').toLowerCase().includes(search.toLowerCase())
  )

  const upcoming = filtered.filter((e) => !isPast(new Date(e.event_date)) || format(new Date(e.event_date), 'yyyy-MM-dd') === format(new Date(), 'yyyy-MM-dd'))
  const past = filtered.filter((e) => isPast(new Date(e.event_date)) && format(new Date(e.event_date), 'yyyy-MM-dd') !== format(new Date(), 'yyyy-MM-dd'))

  async function createEvent(e: React.FormEvent) {
    e.preventDefault()
    if (!form.name || !form.event_date) return
    setCreating(true)
    const { data, error } = await supabase.from('events').insert({
      name: form.name,
      event_date: form.event_date,
      event_time: form.event_time || null,
      location: form.location || null,
      description: form.description || null,
      created_by: currentProfile.id,
    }).select('*, creator:profiles!events_created_by_fkey(id,full_name,avatar_url)').single()

    if (!error && data) {
      // Auto-populate template tasks
      await fetch('/api/events/populate-template', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventId: data.id, eventDate: data.event_date }),
      })
      setEvents((prev) => [data as Event, ...prev].sort((a, b) => a.event_date.localeCompare(b.event_date)))
      setForm({ name: '', event_date: '', event_time: '', location: '', description: '' })
      setShowCreate(false)
    }
    setCreating(false)
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#343C6A]">Events</h1>
          <p className="text-sm text-[#718EBF] mt-0.5">{events.length} total</p>
        </div>
        {canManage && (
          <Button onClick={() => setShowCreate(true)} className="gap-2">
            <Plus className="h-4 w-4" /> New event
          </Button>
        )}
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        <Input placeholder="Search events..." className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      {/* Upcoming */}
      {upcoming.length > 0 && (
        <div>
          <h2 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">Upcoming</h2>
          <div className="space-y-3">
            {upcoming.map((event) => <EventCard key={event.id} event={event} />)}
          </div>
        </div>
      )}

      {/* Past */}
      {past.length > 0 && (
        <div>
          <h2 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">Past</h2>
          <div className="space-y-3">
            {past.map((event) => <EventCard key={event.id} event={event} past />)}
          </div>
        </div>
      )}

      {filtered.length === 0 && (
        <div className="text-center py-16 text-[#718EBF]">
          <Calendar className="h-10 w-10 mx-auto mb-3 text-slate-200" />
          <p className="font-medium">No events yet</p>
          {canManage && <p className="text-sm mt-1">Create your first event to get started</p>}
        </div>
      )}

      {/* Create event dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Create event</DialogTitle>
          </DialogHeader>
          <form onSubmit={createEvent} className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Event name *</label>
              <Input placeholder="e.g. Careers at Bankwest" value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} required />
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
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Location</label>
              <Input placeholder="e.g. USYD Business School" value={form.location} onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))} />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Description</label>
              <Input placeholder="Brief description..." value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} />
            </div>
            <p className="text-xs text-[#1814F3] bg-[#E8EDFF] rounded-lg p-3">
              🎯 Standard event tasks will be automatically created from the template and deadlines calculated from the event date.
            </p>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
              <Button type="submit" disabled={creating || !form.name || !form.event_date}>
                {creating ? 'Creating...' : 'Create event'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function EventCard({ event, past }: { event: Event; past?: boolean }) {
  const d = new Date(event.event_date)
  const tasks = (event.event_tasks ?? []) as EventTask[]
  const completed = tasks.filter((t) => t.status === 'completed').length
  const outstanding = tasks.filter((t) => t.status !== 'completed')
  const progress = tasks.length > 0 ? Math.round((completed / tasks.length) * 100) : 0

  return (
    <Link href={`/events/${event.id}`}>
      <Card className={`hover:shadow-md transition-all cursor-pointer group ${past ? 'opacity-70' : ''}`}>
        <CardContent className="p-5">
          <div className="flex gap-5">
            {/* Date pill */}
            <div className={`text-center px-4 py-3 rounded-xl flex-shrink-0 self-start ${past ? 'bg-[#F5F7FA]' : 'bg-[#E8EDFF]'}`}>
              <div className="text-xs font-semibold text-[#718EBF] uppercase">{format(d, 'MMM')}</div>
              <div className={`text-3xl font-bold leading-tight ${past ? 'text-slate-400' : 'text-[#1814F3]'}`}>{format(d, 'd')}</div>
              <div className="text-xs text-[#718EBF]">{format(d, 'yyyy')}</div>
            </div>

            {/* Main content */}
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2 mb-1">
                <h3 className="font-bold text-[#343C6A] text-lg leading-tight">{event.name}</h3>
                <ArrowRight className="h-4 w-4 text-slate-200 group-hover:text-[#1814F3] transition-colors flex-shrink-0 mt-1" />
              </div>

              <div className="flex flex-wrap items-center gap-3 mb-3">
                {event.location && (
                  <span className="flex items-center gap-1 text-sm text-[#718EBF]">
                    <MapPin className="h-3.5 w-3.5" />{event.location}
                  </span>
                )}
                {event.event_time && (
                  <span className="flex items-center gap-1 text-sm text-[#718EBF]">
                    <Calendar className="h-3.5 w-3.5" />{event.event_time}
                  </span>
                )}
              </div>

              {event.description && (
                <p className="text-sm text-[#718EBF] mb-3 line-clamp-2">{event.description}</p>
              )}

              {tasks.length > 0 && (
                <div className="border-t border-slate-50 pt-3">
                  {/* Progress */}
                  <div className="flex items-center gap-3 mb-2">
                    <div className="flex-1 h-1.5 bg-[#F5F7FA] rounded-full overflow-hidden">
                      <div className="h-full bg-[#16DBAA] rounded-full" style={{ width: `${progress}%` }} />
                    </div>
                    <span className="text-xs font-semibold text-[#343C6A] flex-shrink-0">{completed}/{tasks.length} done</span>
                  </div>

                  {/* Outstanding tasks — show up to 6 */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {outstanding.slice(0, 6).map((task) => {
                      const statusCfg = STATUS_CONFIG[task.status]
                      return (
                        <div key={task.id} className="flex items-center gap-2 min-w-0">
                          <span className={`text-xs px-1.5 py-0.5 rounded-full font-medium flex-shrink-0 ${statusCfg.bg} ${statusCfg.text}`}>
                            {statusCfg.label}
                          </span>
                          <span className="text-xs text-[#343C6A] truncate flex-1">{task.action_item}</span>
                          {task.assignee && (
                            <Avatar className="h-5 w-5 flex-shrink-0">
                              <AvatarImage src={task.assignee.avatar_url ?? undefined} />
                              <AvatarFallback className="text-xs">{getInitials(task.assignee.full_name)}</AvatarFallback>
                            </Avatar>
                          )}
                        </div>
                      )
                    })}
                  </div>
                  {outstanding.length > 6 && (
                    <p className="text-xs text-slate-400 mt-1.5">+{outstanding.length - 6} more outstanding</p>
                  )}
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </Link>
  )
}
