import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { EventsClient } from './events-client'
import { canAssignTasks, type Profile } from '@/types'

export default async function EventsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const [
    { data: profile },
    { data: events },
    { data: members },
  ] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).single(),
    supabase.from('events').select('*, creator:profiles!events_created_by_fkey(id,full_name,avatar_url), event_tasks(id, action_item, status, portfolio, assigned_to, assignee:profiles!event_tasks_assigned_to_fkey(id,full_name,avatar_url))').order('event_date', { ascending: true }),
    supabase.from('profiles').select('id,full_name,avatar_url,email,role,portfolio').eq('status', 'active').order('full_name'),
  ])

  if (!profile) redirect('/login')

  return (
    <EventsClient
      initialEvents={events ?? []}
      members={members as Profile[] ?? []}
      currentProfile={profile as Profile}
      canManage={canAssignTasks((profile as Profile).role)}
    />
  )
}
