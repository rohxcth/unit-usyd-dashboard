import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export const fail = (error: string, status = 400) => NextResponse.json({ error }, { status })

/** Runs as the signed-in member, so the database's access rules apply to everything it does. */
export async function withUser(fn: (ctx: { supabase: Awaited<ReturnType<typeof createClient>>; userId: string }) => Promise<Response>) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return fail('Please sign in again', 401)
    return await fn({ supabase, userId: user.id })
  } catch (err) {
    console.error('[api]', err)
    return fail('Something went wrong. Please try again.', 500)
  }
}

/** Keeps only the fields a caller may set. Empty strings are stored as null. */
export function pick(body: Record<string, unknown>, fields: string[]) {
  return Object.fromEntries(fields.filter((f) => f in body).map((f) => [f, body[f] === '' ? null : body[f]]))
}

/** The database silently skips rows you may not change, so an empty result means no permission. */
export function result({ data, error }: { data: unknown[] | null; error: { message: string; code?: string } | null }) {
  if (error) return fail(error.code === '42501' ? "You don't have access to do that" : error.message, error.code === '42501' ? 403 : 400)
  if (!data?.length) return fail("You don't have access to change this", 403)
  return NextResponse.json({ data: data[0] })
}
