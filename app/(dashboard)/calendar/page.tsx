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

  // User's own tasks with due dates
  const { data: userTasks } = await supabase
    .from('tasks')
    .select('id,title,due_date,status,portfolio')
    .eq('assigned_to', user.id)
    .not('due_date', 'is', null)
    .neq('status', 'completed')

  // User's assigned event tasks with deadlines
  const { data: userEventTasks } = await supabase
    .from('event_tasks')
    .select('id,action_item,deadline,status,portfolio,event:events(id,name)')
    .eq('assigned_to', user.id)
    .not('deadline', 'is', null)
    .neq('status', 'completed')

  return (
    <CalendarClient
      initialCalEvents={calEvents ?? []}
      meetings={meetings ?? []}
      events={events ?? []}
      userTasks={userTasks ?? []}
      userEventTasks={(userEventTasks ?? []) as any}
      currentProfile={profile as Profile}
    />
  )
}
