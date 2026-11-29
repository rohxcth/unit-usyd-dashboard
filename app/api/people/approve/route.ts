import { createServiceClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import { sendApprovalResultEmail, sendApprovalRequestEmail } from '@/lib/resend'
import { CORE_ROLES } from '@/types'

export async function POST(request: Request) {
  try {
    const { requestId, userId, approve, reviewerId } = await request.json()
    const supabase = await createServiceClient()

    // Update approval request
    await supabase.from('approval_requests').update({
      status: approve ? 'approved' : 'rejected',
      reviewed_by: reviewerId,
      reviewed_at: new Date().toISOString(),
    }).eq('id', requestId)

    // Update profile status
    if (approve) {
      await supabase.from('profiles').update({ status: 'active' }).eq('id', userId)
    }

    // Email the applicant
    const { data: profile } = await supabase.from('profiles').select('*').eq('id', userId).single()
    if (profile?.email) {
      await sendApprovalResultEmail(profile.email, profile.full_name ?? profile.email, approve)
    }

    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('Approval error:', err)
    return NextResponse.json({ error: 'Failed' }, { status: 500 })
  }
}
