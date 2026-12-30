import { fail, result, withUser } from '@/lib/route'

export async function POST(request: Request) {
  const { sponsorId, body } = await request.json()
  if (!sponsorId || !body?.trim()) return fail('Write something to log first')
  return withUser(async ({ supabase, userId }) =>
    result(await supabase.from('sponsor_logs').insert({ sponsor_id: sponsorId, author_id: userId, body: body.trim() }).select('id')))
}
