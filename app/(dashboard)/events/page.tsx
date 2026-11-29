import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { EventsClient } from './events-client'
import { isCore, isDirector } from '@/types'
import type { Profile } from '@/types'

export default async function EventsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single()
  if (!profile) redirect('/login')

  const { data: events } = await supabase
    .from('events')
    .select('*, creator:profiles!events_created_by_fkey(id,full_name,avatar_url), event_tasks(id, action_item, status, portfolio, assigned_to, assignee:profiles!event_tasks_assigned_to_fkey(id,full_name,avatar_url))')
    .order('event_date', { ascending: true })

  const { data: members } = await supabase
    .from('profiles')
    .select('id,full_name,avatar_url,email,role,portfolio')
    .eq('status', 'active')
    .order('full_name')

  const canManage = isCore(profile.role) || isDirector(profile.role)

  return (
    <EventsClient
      initialEvents={events ?? []}
      members={members as Profile[] ?? []}
      currentProfile={profile as Profile}
      canManage={canManage}
    />
  )
}
