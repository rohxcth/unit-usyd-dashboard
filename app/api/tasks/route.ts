import { NextResponse } from 'next/server'
import { fail, pick, result, withUser } from '@/lib/route'
import { groupMembers, personName, type Person } from '@/lib/org'
import { sendTaskAssignedEmail } from '@/lib/resend'
import { formatDate } from '@/lib/utils'

const FIELDS = ['title', 'notes', 'assignee_ids', 'assignee_groups', 'priority', 'due_date', 'status', 'is_private']

export async function POST(request: Request) {
  const body = await request.json()
  return withUser(async ({ supabase, userId }) => {
    const ids: string[] = body.assignee_ids ?? [], groups: string[] = body.assignee_groups ?? []
    if (!body.title?.trim()) return fail('Give the task a title')
    if (!ids.length && !groups.length) return fail('Pick at least one person or portfolio')

    const { data: people } = await supabase.from('profiles').select('id,full_name,avatar_url,email,role,portfolio,status,extra_access')
    const everyone = (people ?? []) as Person[]
    const on = [...new Set([...ids, ...groups.flatMap((g) => groupMembers(g, everyone).map((p) => p.id))])]
    const portfolio = body.sponsor_id ? 'sponsorship' : everyone.find((p) => p.id === on[0])?.portfolio ?? 'core'

    const { data, error } = await supabase.from('tasks')
      .insert({ ...pick(body, [...FIELDS, 'meeting_id', 'sponsor_id', 'from_action']), title: body.title.trim(), portfolio, assigned_by: userId })
      .select('id,title,due_date,notes').single()
    if (error) return fail(error.message)

    await Promise.allSettled(everyone.filter((p) => on.includes(p.id) && p.id !== userId && p.status === 'active').map((p) =>
      sendTaskAssignedEmail(p.email, p.full_name ?? p.email, data.title, personName(userId, everyone), data.due_date ? formatDate(data.due_date) : null, data.notes)))
    return NextResponse.json({ data })
  })
}

export async function PATCH(request: Request) {
  const { taskId, isEventTask, ...body } = await request.json()
  if (!taskId) return fail('Missing taskId')
  return withUser(async ({ supabase }) => result(isEventTask
    ? await supabase.from('event_tasks').update(pick(body, ['status'])).eq('id', taskId).select('id')
    : await supabase.from('tasks').update(pick(body, FIELDS)).eq('id', taskId).select('id')))
}

export async function DELETE(request: Request) {
  const { taskId } = await request.json()
  if (!taskId) return fail('Missing taskId')
  return withUser(async ({ supabase }) => result(await supabase.from('tasks').delete().eq('id', taskId).select('id')))
}
