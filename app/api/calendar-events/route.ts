import { fail, pick, result, withUser } from '@/lib/route'

const FIELDS = ['title', 'event_date', 'event_time', 'kind', 'description', 'chapter', 'venue', 'tbc']

export async function POST(request: Request) {
  const body = await request.json()
  if (!body.title?.trim() || !body.event_date) return fail('Add a title and date')
  return withUser(async ({ supabase, userId }) =>
    result(await supabase.from('calendar_events').insert({ ...pick(body, FIELDS), created_by: userId }).select('id')))
}

export async function PATCH(request: Request) {
  const { id, ...body } = await request.json()
  if (!id) return fail('Missing id')
  return withUser(async ({ supabase }) => result(await supabase.from('calendar_events').update(pick(body, FIELDS)).eq('id', id).select('id')))
}

export async function DELETE(request: Request) {
  const { id } = await request.json()
  if (!id) return fail('Missing id')
  return withUser(async ({ supabase }) => result(await supabase.from('calendar_events').delete().eq('id', id).select('id')))
}
