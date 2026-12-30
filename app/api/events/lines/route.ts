import { fail, pick, result, withUser } from '@/lib/route'

/** Rows on an event's overview: the firms coming and the budget lines. */
const LINES: Record<string, { table: 'event_sponsors' | 'event_budget'; name: string; fields: string[] }> = {
  firm: { table: 'event_sponsors', name: 'firm', fields: ['firm', 'sponsor_id', 'status', 'reps', 'note'] },
  budget: { table: 'event_budget', name: 'item', fields: ['item', 'kind', 'amount', 'note'] },
}

export async function POST(request: Request) {
  const { line, event_id, ...body } = await request.json(), l = LINES[line]
  if (!l || !event_id) return fail('Missing details')
  if (!body[l.name]?.trim()) return fail('Add a name')
  return withUser(async ({ supabase }) => result(await supabase.from(l.table).insert({ ...pick(body, l.fields), event_id }).select('id')))
}

export async function PATCH(request: Request) {
  const { line, id, ...body } = await request.json(), l = LINES[line]
  if (!l || !id) return fail('Missing details')
  if (l.name in body && !body[l.name]?.trim()) return fail('Add a name')
  return withUser(async ({ supabase }) => result(await supabase.from(l.table).update(pick(body, l.fields)).eq('id', id).select('id')))
}

export async function DELETE(request: Request) {
  const { line, id } = await request.json(), l = LINES[line]
  if (!l || !id) return fail('Missing details')
  return withUser(async ({ supabase }) => result(await supabase.from(l.table).delete().eq('id', id).select('id')))
}
