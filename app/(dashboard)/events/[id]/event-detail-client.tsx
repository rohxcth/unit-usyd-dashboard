'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Calendar, MapPin } from 'lucide-react'
import { ConfirmButton, ErrorNote, Segmented } from '@/components/ui/native'
import { send } from '@/lib/api'
import { CATEGORIES, teachingWeek, type BudgetLine, type EventFirm } from '@/lib/events'
import { cn } from '@/lib/utils'
import { fmtDay, fmtTime, type Person } from '@/lib/org'
import type { Event, EventTask } from '@/types'
import { Overview } from './overview'
import { Tracker } from './tracker'

export type Treasury = { plan: number | null; out: number; in: number } | null

export function EventDetailClient({ event, tasks, firms, budget, treasury, sponsors, people, me, canManage, startTab }: {
  event: Event; tasks: EventTask[]; firms: EventFirm[]; budget: BudgetLine[]; treasury: Treasury
  sponsors: { id: string; name: string }[]; people: Person[]; me: Person; canManage: boolean; startTab: 'overview' | 'tracker'
}) {
  const router = useRouter()
  const [tab, setTab] = useState(startTab), [error, setError] = useState<string | null>(null)
  const done = tasks.filter((t) => t.status === 'completed').length
  const c = event.category && CATEGORIES[event.category]
  const time = [fmtTime(event.event_time), fmtTime(event.end_time)].filter(Boolean).join(' to ')

  /** Saves, then reloads the page data (dates and switches change the checklist too). */
  async function save(method: 'POST' | 'PATCH' | 'DELETE', url: string, body: Record<string, unknown>) {
    const res = await send(method, url, body)
    setError(res.error)
    if (!res.error) router.refresh()
    return !res.error
  }
  const saveEvent = (body: Partial<Event>) => save('PATCH', '/api/events', { eventId: event.id, ...body })
  async function remove() {
    const res = await send('DELETE', '/api/events', { eventId: event.id })
    if (res.error) setError(res.error); else { router.push('/events'); router.refresh() }
  }
  function show(t: 'overview' | 'tracker') {
    setTab(t)
    window.history.replaceState(null, '', t === 'tracker' ? '?tab=tracker' : window.location.pathname)
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <Link href="/events" className="inline-flex items-center gap-2 text-sm text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" /> All events</Link>
        {canManage && <ConfirmButton label="Delete event" onConfirm={remove} />}
      </div>
      <div className={cn('rounded-2xl bg-navy p-6 text-white', c && `border-l-[12px] ${c.edge}`)}>
        <div className="flex flex-wrap items-center gap-3"><h1 className="text-2xl font-bold">{event.name}</h1>{c && <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-semibold', c.fill)}>{c.label}</span>}</div>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-white/90">
          <span className="flex items-center gap-1.5"><Calendar className="h-4 w-4" />{[fmtDay(event.event_date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), teachingWeek(event.event_date), time].filter(Boolean).join(' · ')}</span>
          {event.tbc && <span className="rounded-full bg-white/20 px-2 py-0.5 text-xs font-medium">Date TBC</span>}
          {event.location && <span className="flex items-center gap-1.5"><MapPin className="h-4 w-4" />{event.location}</span>}
        </div>
        {tasks.length > 0 && (
          <div className="mt-4 flex items-center gap-3">
            <span className="h-2 flex-1 overflow-hidden rounded-full bg-white/20"><span className="block h-full rounded-full bg-white transition-all" style={{ width: `${(done / tasks.length) * 100}%` }} /></span>
            <span className="text-sm font-semibold">{done}/{tasks.length} tasks done</span>
          </div>
        )}
      </div>
      <Segmented size="lg" label="Event sections" value={tab} onChange={show} options={[['overview', 'Overview'], ['tracker', 'Tracker']]} />
      <ErrorNote>{error}</ErrorNote>
      {tab === 'overview'
        ? <Overview event={event} firms={firms} budget={budget} treasury={treasury} sponsors={sponsors} people={people} canManage={canManage} save={save} saveEvent={saveEvent} />
        : <Tracker event={event} tasks={tasks} people={people} me={me} canManage={canManage} save={save} saveEvent={saveEvent} />}
    </div>
  )
}
