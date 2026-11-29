import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { TasksClient } from './tasks-client'
import type { Profile } from '@/types'
import { isCore, isDirector } from '@/types'

export default async function TasksPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single()
  if (!profile) redirect('/login')

  const userIsCore = isCore(profile.role)
  const userIsDirector = isDirector(profile.role)

  let query = supabase
    .from('tasks')
    .select(`
      *,
      assignee:profiles!tasks_assigned_to_fkey(id,full_name,avatar_url,email,role),
      assigner:profiles!tasks_assigned_by_fkey(id,full_name,avatar_url)
    `)
    .order('created_at', { ascending: false })

  if (!userIsCore) {
    if (userIsDirector) {
      query = query.eq('portfolio', profile.portfolio)
    } else {
      query = query.eq('assigned_to', user.id)
    }
  }

  const { data: tasks } = await query

  // Get members for assigning (directors + core + subcom)
  const { data: members } = await supabase
    .from('profiles')
    .select('id,full_name,avatar_url,email,role,portfolio')
    .eq('status', 'active')
    .order('full_name')

  return (
    <TasksClient
      initialTasks={tasks ?? []}
      members={members as Profile[] ?? []}
      currentProfile={profile as Profile}
      canAssign={userIsCore || userIsDirector}
    />
  )
}
