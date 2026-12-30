import { fail, result, withUser } from '@/lib/route'
import { readDate } from '@/lib/finance'

/** Saves the starting bank balance. */
export async function POST(request: Request) {
  const body = await request.json(), amount = Math.round(Number(body.amount) * 100) / 100, on_date = readDate(String(body.on_date ?? ''))
  if (body.amount === '' || body.amount === null || !Number.isFinite(amount) || Math.abs(amount) >= 1e7) return fail('Enter an amount')
  if (!on_date) return fail('Choose a date')
  return withUser(async ({ supabase }) => result(await supabase.from('finance_start').upsert({ id: true, balance: amount, on_date }).select('id')))
}
