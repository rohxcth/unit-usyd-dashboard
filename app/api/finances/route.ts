import { NextResponse } from 'next/server'
import { fail, result, withUser } from '@/lib/route'
import { isCategory, readDate } from '@/lib/finance'

type Row = Record<string, unknown>
/** Checks what a person or a bank file sent. Returns a message when something is wrong. */
function clean(body: Row, partial = false): Row | string {
  const out: Row = {}, has = (k: string) => k in body || !partial
  if (has('happened_on')) { const d = readDate(String(body.happened_on ?? '')); if (!d) return 'Choose a date'; out.happened_on = d }
  if (has('description')) { const t = String(body.description ?? '').trim().slice(0, 300); if (!t) return 'Say what it was for'; out.description = t }
  if (has('amount')) { const n = Math.round(Number(body.amount) * 100) / 100; if (!n || Math.abs(n) >= 1e7) return 'Enter an amount'; out.amount = n }
  if ('category' in body) { if (!isCategory(body.category)) return 'Choose a category'; out.category = body.category }
  if ('event_id' in body) out.event_id = body.event_id || null
  if ('note' in body) out.note = String(body.note ?? '').trim().slice(0, 1000) || null
  if ('receipt_url' in body) { const u = String(body.receipt_url ?? '').trim(); if (u && !/^https:\/\/\S+$/.test(u)) return 'A receipt link starts with https://'; out.receipt_url = u || null }
  if ('cost_type' in body) { if (body.cost_type && !['fixed', 'variable'].includes(String(body.cost_type))) return 'Choose fixed or variable'; out.cost_type = body.cost_type || null }
  if ('for_year' in body) { const y = body.for_year ? Number(body.for_year) : null; if (y !== null && (!Number.isInteger(y) || y < 2020 || y > 2100)) return 'Choose a year'; out.for_year = y }
  return out
}

/** Adds one entry, or many from a bank file. Lines already added are skipped. */
export async function POST(request: Request) {
  const body = await request.json()
  if (!Array.isArray(body.lines)) {
    const row = clean(body)
    if (typeof row === 'string') return fail(row)
    return withUser(async ({ supabase }) => result(await supabase.from('finance_entries').insert(row).select('id')))
  }
  if (!body.lines.length || body.lines.length > 5000) return fail('Import between 1 and 5,000 lines at a time')
  const rows: Row[] = []
  for (const line of body.lines as Row[]) {
    const row = clean(line)
    if (typeof row === 'string' || typeof line.import_key !== 'string') return fail('Some lines in that file could not be read')
    rows.push({ ...row, import_key: line.import_key.slice(0, 400) })
  }
  return withUser(async ({ supabase }) => {
    const { data, error } = await supabase.from('finance_entries').upsert(rows, { onConflict: 'import_key', ignoreDuplicates: true }).select('id')
    if (error) return fail(error.code === '42501' ? "You don't have access to do that" : error.message, error.code === '42501' ? 403 : 400)
    return NextResponse.json({ data: { added: data.length, repeated: rows.length - data.length } })
  })
}

export async function PATCH(request: Request) {
  const { id, ...body } = await request.json(), row = clean(body, true)
  if (!id) return fail('Missing entry')
  if (typeof row === 'string') return fail(row)
  return withUser(async ({ supabase }) => result(await supabase.from('finance_entries').update(row).eq('id', id).select('id')))
}

export async function DELETE(request: Request) {
  const { id } = await request.json()
  if (!id) return fail('Missing entry')
  return withUser(async ({ supabase }) => result(await supabase.from('finance_entries').delete().eq('id', id).select('id')))
}
