import { fail, pick, result, withUser } from '@/lib/route'

export async function PATCH(request: Request) {
  const { taskId, eventId, ...body } = await request.json()
  if (!taskId && !eventId) return fail('Missing taskId or eventId')
  return withUser(async ({ supabase }) => result(taskId
    ? await supabase.from('event_tasks').update(pick(body, ['status', 'assigned_to'])).eq('id', taskId).select('id')
    : await supabase.from('events').update(pick(body, ['name', 'event_date', 'event_time', 'location', 'description'])).eq('id', eventId).select('id')))
}

export async function DELETE(request: Request) {
  const { taskId, eventId } = await request.json()
  if (!taskId && !eventId) return fail('Missing taskId or eventId')
  // Deleting an event also removes its checklist (the database cascades it).
  return withUser(async ({ supabase }) => result(taskId
    ? await supabase.from('event_tasks').delete().eq('id', taskId).select('id')
    : await supabase.from('events').delete().eq('id', eventId).select('id')))
}
