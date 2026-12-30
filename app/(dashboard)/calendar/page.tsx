import { loadMyEventTasks, loadSession, loadTasks } from '@/lib/session'
import { canSeeSponsors, isCorePerson, meetingMembers, taskPeople } from '@/lib/org'
import { CATEGORIES } from '@/lib/events'
import { followUpOverdue, isClosed, type Sponsor } from '@/lib/sponsors'
import { CalendarClient, type CalItem } from './calendar-client'
import type { CalendarEvent, Event, Meeting } from '@/types'

export default async function CalendarPage() {
  const session = await loadSession()
  const { supabase, me, people } = session
  const sponsorsOn = canSeeSponsors(me)
  const [{ data: dates }, { data: meetings }, { data: events }, tasks, eventTasks, { data: firms }] = await Promise.all([
    supabase.from('calendar_events').select('*'),
    supabase.from('meetings').select('*'),
    supabase.from('events').select('id,name,event_date,event_time,location,tbc,category'),
    loadTasks(session),
    loadMyEventTasks(session),
    sponsorsOn ? supabase.from('sponsors').select('id,name,status,follow_up_date,next_action,flag').eq('owner_id', me.id) : Promise.resolve({ data: [] }),
  ])
  const items: CalItem[] = [
    ...((meetings ?? []) as Meeting[])
      .filter((m) => m.attendee_ids.length ? m.attendee_ids.includes(me.id) : meetingMembers(m.group_key, people).some((p) => p.id === me.id))
      .map((m) => ({ id: m.id, kind: 'meeting' as const, date: m.meeting_date, time: m.meeting_time, title: m.title, sub: m.location, href: `/meetings/${m.id}` })),
    ...[...tasks.filter((t) => taskPeople(t, people).includes(me.id)), ...eventTasks].filter((t) => t.status !== 'completed' && t.due_date)
      .map((t) => ({ id: t.id, kind: 'task' as const, date: t.due_date!, time: null, title: t.title, sub: t.event?.name ?? t.sponsor?.name ?? null, href: t.event ? `/events/${t.event.id}` : '/tasks' })),
    ...((firms ?? []) as Sponsor[]).filter((f) => f.follow_up_date && !isClosed(f))
      .map((f) => ({ id: f.id, kind: 'sponsor' as const, date: f.follow_up_date!, time: null, title: `${f.name}: follow up`, sub: f.next_action, href: `/sponsors/${f.id}`, late: followUpOverdue(f) })),
    ...((events ?? []) as Event[]).map((e) => ({ id: e.id, kind: 'usyd' as const, date: e.event_date, time: e.event_time, title: e.name, sub: [e.category && CATEGORIES[e.category].label, e.tbc && 'date to be confirmed', e.location].filter(Boolean).join(' · ') || null, href: `/events/${e.id}` })),
    ...((dates ?? []) as CalendarEvent[]).map((e) => ({
      id: e.id, kind: (e.kind === 'meeting' ? 'key' : e.kind) as 'key' | 'usyd' | 'national', date: e.event_date, time: e.event_time, title: e.title,
      sub: [e.chapter, e.audience, e.tbc && 'date to be confirmed', e.description].filter(Boolean).join(' · ') || null,
      entry: e, editable: isCorePerson(me) || e.created_by === me.id,
    })),
  ]
  return <CalendarClient items={items} showSponsors={sponsorsOn} />
}
