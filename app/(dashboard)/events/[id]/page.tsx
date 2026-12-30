import { createClient } from '@/lib/supabase/server'
import { redirect, notFound } from 'next/navigation'
import { EventDetailClient } from './event-detail-client'
import { canAssignTasks, type Profile } from '@/types'

export default async function EventDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const [
    { data: profile },
    { data: event },
    { data: eventTasks },
    { data: members },
  ] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).single(),
    supabase.from('events').select('*, creator:profiles!events_created_by_fkey(id,full_name,avatar_url)').eq('id', id).single(),
    supabase.from('event_tasks').select('*, assignee:profiles!event_tasks_assigned_to_fkey(id,full_name,avatar_url,email,role)').eq('event_id', id).order('deadline', { ascending: true }),
    supabase.from('profiles').select('id,full_name,avatar_url,email,role,portfolio').eq('status', 'active').order('full_name'),
  ])

  if (!profile) redirect('/login')
  if (!event) notFound()

  return (
    <EventDetailClient
      event={event}
      initialTasks={eventTasks ?? []}
      members={members as Profile[] ?? []}
      currentProfile={profile as Profile}
      canManage={canAssignTasks((profile as Profile).role)}
    />
  )
}
