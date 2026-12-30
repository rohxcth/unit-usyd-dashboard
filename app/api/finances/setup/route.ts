import { fail, result, withUser } from '@/lib/route'
import { isCategory, readDate } from '@/lib/finance'

/** Saves the starting bank balance, or the budget for one category. */
export async function POST(request: Request) {
  const body = await request.json(), amount = Math.round(Number(body.amount) * 100) / 100
  if (body.amount === '' || body.amount === null || !Number.isFinite(amount) || Math.abs(amount) >= 1e7) return fail('Enter an amount')
  if (body.kind === 'start') {
    const on_date = readDate(String(body.on_date ?? ''))
    if (!on_date) return fail('Choose a date')
    return withUser(async ({ supabase }) => result(await supabase.from('finance_start').upsert({ id: true, balance: amount, on_date }).select('id')))
  }
  const year = Number(body.year)
  if (!isCategory(body.category) || !Number.isInteger(year)) return fail('Choose a category')
  if (amount < 0) return fail('A budget cannot be negative')
  return withUser(async ({ supabase }) => result(await supabase.from('finance_budgets').upsert({ year, category: body.category, amount }).select('category')))
}
