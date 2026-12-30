import { NextResponse } from 'next/server'
import { today } from '@/lib/org'
import { fail, withUser } from '@/lib/route'

/** Ticks off a firm's next step: clears it, logs it, and closes the task made from it. */
export async function POST(request: Request) {
  const { sponsorId } = await request.json()
  if (!sponsorId) return fail('Missing sponsorId')
  return withUser(async ({ supabase, userId }) => {
    const { data: firm } = await supabase.from('sponsors').select('id,status,next_action,flag,emailed_on,chased_on').eq('id', sponsorId).maybeSingle()
    if (!firm) return fail("You don't have access to change this", 403)
    const action = firm.next_action || (firm.flag === 'replyneeded' ? 'Replied' : 'Follow-up')
    // Following up with someone who has never replied starts the count towards trying a new contact.
    const followedUp = firm.status === 'sent_awaiting' && (!firm.next_action || /follow|chase/i.test(firm.next_action))
    const chase = !followedUp ? {} : !firm.emailed_on ? { emailed_on: today() } : !firm.chased_on && firm.emailed_on < today() ? { chased_on: today() } : {}
    const { error } = await supabase.from('sponsors').update({
      ...chase,
      next_action: null, follow_up_date: null, updated_at: new Date().toISOString(), ...(firm.flag === 'replyneeded' ? { flag: null } : {}),
    }).eq('id', sponsorId)
    if (error) return fail(error.message)
    await supabase.from('sponsor_logs').insert({ sponsor_id: sponsorId, author_id: userId, body: `Done: ${action}` })
    if (firm.next_action) {
      await supabase.from('tasks').update({ status: 'completed' }).eq('sponsor_id', sponsorId).eq('from_action', firm.next_action).neq('status', 'completed')
    }
    return NextResponse.json({ data: { id: sponsorId } })
  })
}
