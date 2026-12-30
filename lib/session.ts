import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import type { Profile, Task } from '@/types'
import type { Person } from './org'

export const TASK_SELECT = '*, sponsor:sponsors(id,name), meeting:meetings(id,title,meeting_date)'

/** The signed-in member plus everyone's names. Redirects if nobody is signed in. */
export async function loadSession() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const { data } = await supabase.from('profiles')
    .select('id,full_name,avatar_url,email,role,portfolio,status,extra_access').order('full_name')
  const people = (data ?? []) as Person[]
  const me = people.find((p) => p.id === user.id)
  if (!me) redirect('/login')
  return { supabase, me: me as Person & Profile, people }
}
type Session = Awaited<ReturnType<typeof loadSession>>

/** All tasks this person is allowed to see (the database decides). */
export async function loadTasks({ supabase }: Session): Promise<Task[]> {
  const { data, error } = await supabase.from('tasks').select(TASK_SELECT).order('created_at')
  if (error) throw new Error(`Could not load tasks: ${error.message}`)
  return data as Task[]
}

/** Event checklist items assigned to this person, shaped like tasks. */
export async function loadMyEventTasks({ supabase, me }: Session): Promise<Task[]> {
  const { data } = await supabase.from('event_tasks').select('*, event:events(id,name)').eq('assigned_to', me.id)
  return (data ?? []).map((e) => ({
    id: e.id, title: e.action_item, notes: e.action_details, assigned_to: e.assigned_to, assigned_by: null,
    portfolio: e.portfolio, event_id: e.event_id, due_date: e.deadline, status: e.status, is_private: false,
    assignee_ids: [e.assigned_to], assignee_groups: [], priority: 'med', done_on: null, meeting_id: null,
    sponsor_id: null, pipeline_stage: null, from_action: null, last_update: null, last_update_by: null,
    created_at: e.created_at, updated_at: e.updated_at, event: e.event, is_event_task: true,
  }) as Task)
}
