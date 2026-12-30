// Under /api/auth so that members who are still waiting for approval can reach it.
import { NextResponse } from 'next/server'
import { fail, withUser } from '@/lib/route'
import { createServiceClient } from '@/lib/supabase/server'
import { sendApprovalRequestEmail } from '@/lib/resend'
import { ROLE_LABELS } from '@/types'

export async function POST(request: Request) {
  const { role } = await request.json()
  if (!(role in ROLE_LABELS)) return fail('Pick your role')
  return withUser(async ({ supabase, userId }) => {
    const { data, error } = await supabase.from('profiles').update({ requested_role: role }).eq('id', userId).select('full_name,email').single()
    if (error) return fail(error.message)
    // New members can't read other profiles, so look up who to notify on the server.
    const { data: presidents } = await createServiceClient().from('profiles').select('email').eq('role', 'president').eq('status', 'active')
    if (presidents?.length) {
      await sendApprovalRequestEmail(presidents.map((p) => p.email), data.full_name ?? data.email, data.email).catch((e) => console.error('[request email]', e))
    }
    return NextResponse.json({ data })
  })
}
