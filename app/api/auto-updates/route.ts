import { NextResponse } from 'next/server'
import { fail, withUser } from '@/lib/route'

/** Undo, accept or ignore one automatic update. The database checks the person may change sponsors. */
export async function POST(request: Request) {
  const { id, action, sponsorId } = await request.json()
  if (!id || !['undo', 'accept', 'ignore'].includes(action)) return fail('Missing update')
  return withUser(async ({ supabase }) => {
    const { data, error } = action === 'undo'
      ? await supabase.rpc('undo_auto_update', { uid: id })
      : await supabase.rpc('resolve_auto_update', { uid: id, accept: action === 'accept', pick: sponsorId || null })
    if (error) return fail(error.code === '42501' ? "You don't have access to do that" : error.message, error.code === '42501' ? 403 : 400)
    if (!data) return fail('Someone has already dealt with this one')
    return NextResponse.json({ data: { id } })
  })
}
