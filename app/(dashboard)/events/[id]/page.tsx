import { createClient } from '@/lib/supabase/server'
import { redirect, notFound } from 'next/navigation'
import { EventDetailClient } from './event-detail-client'
import { isCore, isDirector } from '@/types'
import type { Profile } from '@/types'

export default async function EventDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single()
  if (!profile) redirect('/login')

  const { data: event } = await supabase
    .from('events')
    .select('*, creator:profiles!events_created_by_fkey(id,full_name,avatar_url)')
    .eq('id', id)
    .single()

  if (!event) notFound()

  const { data: eventTasks } = await supabase
    .from('event_tasks')
    .select('*, assignee:profiles!event_tasks_assigned_to_fkey(id,full_name,avatar_url,email,role)')
    .eq('event_id', id)
    .order('deadline', { ascending: true })

  const { data: members } = await supabase
    .from('profiles')
    .select('id,full_name,avatar_url,email,role,portfolio')
    .eq('status', 'active')
    .order('full_name')

  const canManage = isCore(profile.role) || isDirector(profile.role)

  return (
    <EventDetailClient
      event={event}
      initialTasks={eventTasks ?? []}
      members={members as Profile[] ?? []}
      currentProfile={profile as Profile}
      canManage={canManage}
    />
  )
}
