import { EventsClient, type EventRow } from './events-client'
import { loadSession } from '@/lib/session'
import { today } from '@/lib/org'
import { canAssignTasks } from '@/types'

export default async function EventsPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const past = (await searchParams).show === 'past'
  const { supabase, me, people } = await loadSession(), t = today()
  const q = supabase.from('events').select('id,name,event_date,event_time,end_time,location,tbc,category,event_type,cohost,lead_ids,venue_status,room_booking,event_tasks(status,deadline,action_item)')
  const { data, error } = past ? await q.lt('event_date', t).order('event_date', { ascending: false }) : await q.gte('event_date', t).order('event_date').order('event_time')
  if (error) throw new Error(`Could not load events: ${error.message}`)
  return <EventsClient events={(data ?? []) as EventRow[]} people={people} canManage={canAssignTasks(me.role)} past={past} />
}
