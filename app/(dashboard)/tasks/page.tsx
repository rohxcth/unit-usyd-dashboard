import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { TasksClient } from './tasks-client'
import type { Profile } from '@/types'

export default async function TasksPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single()
  if (!profile) redirect('/login')

  // All tasks visible to this user: non-private + private where user is assignee or creator
  const { data: tasks } = await supabase
    .from('tasks')
    .select(`
      *,
      assignee:profiles!tasks_assigned_to_fkey(id,full_name,avatar_url,email,role),
      assigner:profiles!tasks_assigned_by_fkey(id,full_name,avatar_url)
    `)
    .or(`is_private.eq.false,assigned_to.eq.${user.id},assigned_by.eq.${user.id}`)
    .order('created_at', { ascending: false })

  // All event tasks (with event name for context)
  const { data: rawEventTasks } = await supabase
    .from('event_tasks')
    .select(`
      *,
      event:events(id, name),
      assignee:profiles!event_tasks_assigned_to_fkey(id,full_name,avatar_url,email,role)
    `)
    .order('deadline', { ascending: true })

  // Map event tasks to look like regular tasks
  const eventTasks = (rawEventTasks ?? []).map((et) => ({
    id: et.id,
    title: et.action_item,
    notes: et.action_details ?? null,
    assigned_to: et.assigned_to,
    assigned_by: null,
    portfolio: et.portfolio,
    event_id: et.event_id,
    due_date: et.deadline,
    status: et.status,
    created_at: et.created_at,
    updated_at: et.updated_at,
    assignee: et.assignee,
    assigner: null,
    _is_event_task: true as const,
    _event_name: (et.event as { name: string } | null)?.name ?? 'Event',
  }))

  const allTasks = [...(tasks ?? []), ...eventTasks]

  const { data: members } = await supabase
    .from('profiles')
    .select('id,full_name,avatar_url,email,role,portfolio')
    .eq('status', 'active')
    .order('full_name')

  return (
    <TasksClient
      initialTasks={allTasks as any}
      members={members as Profile[] ?? []}
      currentProfile={profile as Profile}
    />
  )
}
