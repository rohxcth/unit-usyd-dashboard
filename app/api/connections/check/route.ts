import { NextResponse } from 'next/server'
import { fail } from '@/lib/route'
import { withPresident } from '@/lib/auto/connect'
import { runChecks } from '@/lib/auto/run'

export const maxDuration = 300

/** The "Check now" button. Does the same as the daily timer, without the weekly email. */
export const POST = () => withPresident(async ({ db }) => {
  const problems = Object.values(await runChecks(db, false)).filter((r) => r.startsWith('failed: ')).map((r) => r.slice(8))
  return problems.length ? fail(problems.join(' ')) : NextResponse.json({ data: { id: 'check' } })
})
