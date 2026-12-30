import { NextResponse } from 'next/server'
import { fail, withUser } from '@/lib/route'
import { sendApprovalResultEmail } from '@/lib/resend'
import { ROLE_PORTFOLIO_MAP, type UserRole } from '@/types'

export async function POST(request: Request) {
  const { userId, approve, role } = await request.json()
  if (!userId || (approve && !role)) return fail('Pick a role first')
  return withUser(async ({ supabase, userId: reviewer }) => {
    const { data, error } = await supabase.from('profiles')
      .update(approve ? { status: 'active', role, portfolio: ROLE_PORTFOLIO_MAP[role as UserRole] ?? null } : { status: 'inactive' })
      .eq('id', userId).select('id,email,full_name')
    if (error) return fail(error.message, 403)
    if (!data?.length) return fail('Only the President can approve members', 403)
    await supabase.from('approval_requests').update({
      status: approve ? 'approved' : 'rejected', reviewed_by: reviewer, reviewed_at: new Date().toISOString(),
    }).eq('user_id', userId)
    await sendApprovalResultEmail(data[0].email, data[0].full_name ?? data[0].email, !!approve).catch((e) => console.error('[approval email]', e))
    return NextResponse.json({ data: data[0] })
  })
}
