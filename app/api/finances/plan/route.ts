import { fail, result, withUser } from '@/lib/route'

const SECTIONS = ['fixed', 'event', 'other', 'reserve', 'income', 'grant']

/** Adds a budget line, or changes one when an id is sent. */
export async function POST(request: Request) {
  const body = await request.json(), row: Record<string, unknown> = {}
  if ('amount' in body || !body.id) {
    const n = Math.round(Number(body.amount) * 100) / 100
    if (body.amount === '' || body.amount === null || !Number.isFinite(n) || n < 0 || n >= 1e7) return fail('Enter an amount of 0 or more')
    row.amount = n
  }
  if ('name' in body || !body.id) { const t = String(body.name ?? '').trim().slice(0, 120); if (!t) return fail('Give it a name'); row.name = t }
  if (body.id) return withUser(async ({ supabase }) => result(await supabase.from('finance_plan').update(row).eq('id', body.id).select('id')))
  const year = Number(body.year)
  if (!SECTIONS.includes(body.section) || !Number.isInteger(year) || year < 2020 || year > 2100) return fail('Choose a section')
  return withUser(async ({ supabase }) => result(await supabase.from('finance_plan').insert({ ...row, year, section: body.section, position: 100 }).select('id')))
}

export async function DELETE(request: Request) {
  const { id } = await request.json()
  if (!id) return fail('Missing line')
  return withUser(async ({ supabase }) => result(await supabase.from('finance_plan').delete().eq('id', id).select('id')))
}
