import { fail, pick, result, withUser } from '@/lib/route'

const FIELDS = ['name', 'event_date', 'event_time', 'end_time', 'location', 'description', 'tbc', 'category', 'event_type', 'format', 'cohost', 'audience', 'capacity',
  'venue_status', 'venue_notes', 'catering_notes', 'lead_ids', 'notes', 'tracker', 'screened', 'room_booking', 'catering', 'payment', 'has_sponsors', 'rego_close', 'semester_start']

const TASK_FIELDS = ['status', 'assigned_to', 'action_item', 'action_details', 'deadline', 'portfolio']

// Saving an event also moves its checklist deadlines and applies its switches (the database does both).
export async function POST(request: Request) {
  const body = await request.json()
  if (body.taskFor) {
    if (!body.action_item?.trim()) return fail('Add a task name')
    return withUser(async ({ supabase }) => result(await supabase.from('event_tasks').insert({ ...pick(body, TASK_FIELDS), event_id: body.taskFor }).select('id')))
  }
  if (!body.name?.trim() || !body.event_date) return fail('Add a name and date')
  return withUser(async ({ supabase, userId }) =>
    result(await supabase.from('events').insert({ ...pick(body, FIELDS), created_by: userId }).select('id')))
}

export async function PATCH(request: Request) {
  const { taskId, eventId, ...body } = await request.json()
  if (!taskId && !eventId) return fail('Missing taskId or eventId')
  return withUser(async ({ supabase }) => result(taskId
    ? await supabase.from('event_tasks').update(pick(body, TASK_FIELDS)).eq('id', taskId).select('id')
    : await supabase.from('events').update(pick(body, FIELDS)).eq('id', eventId).select('id')))
}

export async function DELETE(request: Request) {
  const { taskId, eventId } = await request.json()
  if (!taskId && !eventId) return fail('Missing taskId or eventId')
  // Deleting an event also removes its checklist (the database cascades it).
  return withUser(async ({ supabase }) => result(taskId
    ? await supabase.from('event_tasks').delete().eq('id', taskId).select('id')
    : await supabase.from('events').delete().eq('id', eventId).select('id')))
}
