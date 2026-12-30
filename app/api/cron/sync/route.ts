import { timingSafeEqual } from 'node:crypto'
import { NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { loadLinks } from '@/lib/auto/connect'
import { runChecks } from '@/lib/auto/run'

export const maxDuration = 300

/** Called once a day by the timer in the database, which holds the matching password. */
export async function GET(request: Request) {
  const db = createServiceClient(), { timer } = await loadLinks(db)
  const given = Buffer.from(request.headers.get('authorization') ?? ''), want = Buffer.from(`Bearer ${timer}`)
  if (!timer || given.length !== want.length || !timingSafeEqual(given, want)) return NextResponse.json({ error: 'Not allowed' }, { status: 401 })
  return NextResponse.json(await runChecks(db, true))
}
