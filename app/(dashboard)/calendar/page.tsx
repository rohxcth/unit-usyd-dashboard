import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { CalendarClient } from './calendar-client'
import type { Profile } from '@/types'

export default async function CalendarPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single()
  if (!profile) redirect('/login')

  const { data: calEvents } = await supabase
    .from('calendar_events')
    .select('*')
    .order('event_date', { ascending: true })

  const { data: meetings } = await supabase
    .from('meetings')
    .select('id,title,meeting_date,meeting_time,location')
    .order('meeting_date', { ascending: true })

  const { data: events } = await supabase
    .from('events')
    .select('id,name,event_date,location')
    .order('event_date', { ascending: true })

  return (
    <CalendarClient
      initialCalEvents={calEvents ?? []}
      meetings={meetings ?? []}
      events={events ?? []}
      currentProfile={profile as Profile}
    />
  )
}
