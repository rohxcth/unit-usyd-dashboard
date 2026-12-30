import { fail, pick, result, withUser } from '@/lib/route'

export async function PATCH(request: Request) {
  const { profileId, ...body } = await request.json()
  if (!profileId) return fail('Missing profileId')
  return withUser(async ({ supabase }) => result(await supabase.from('profiles')
    .update(pick(body, ['role', 'portfolio', 'status', 'extra_access'])).eq('id', profileId).select('id')))
}
