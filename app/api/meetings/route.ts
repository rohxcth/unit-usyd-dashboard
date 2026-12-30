import { NextResponse } from 'next/server'
import { fail, pick, result, withUser } from '@/lib/route'
import { sendMeetingCreatedEmail } from '@/lib/resend'
import { formatDate } from '@/lib/utils'

const FIELDS = ['title', 'meeting_date', 'meeting_time', 'location', 'agenda', 'notes', 'attendee_ids']

export async function POST(request: Request) {
  const body = await request.json()
  if (!body.title?.trim() || !body.meeting_date || !body.group_key) return fail('Add a title, date and group')
  return withUser(async ({ supabase, userId }) => {
    const { data, error } = await supabase.from('meetings')
      .insert({ ...pick(body, [...FIELDS, 'group_key']), created_by: userId }).select('id,title,meeting_date,location,attendee_ids').single()
    if (error) return fail(error.code === '42501' ? "You can't create meetings for that group" : error.message)
    const { data: people } = await supabase.from('profiles').select('id,full_name,email').eq('status', 'active')
    const to = (people ?? []).filter((p) => p.id !== userId && data.attendee_ids.includes(p.id)).map((p) => p.email)
    if (to.length) {
      await sendMeetingCreatedEmail(to, people?.find((p) => p.id === userId)?.full_name ?? 'Someone', data.title, formatDate(data.meeting_date), data.location)
        .catch((e) => console.error('[meeting email]', e))
    }
    return NextResponse.json({ data })
  })
}

export async function PATCH(request: Request) {
  const { meetingId, ...body } = await request.json()
  if (!meetingId) return fail('Missing meetingId')
  return withUser(async ({ supabase }) => result(await supabase.from('meetings').update(pick(body, FIELDS)).eq('id', meetingId).select('id')))
}

export async function DELETE(request: Request) {
  const { meetingId } = await request.json()
  if (!meetingId) return fail('Missing meetingId')
  return withUser(async ({ supabase }) => result(await supabase.from('meetings').delete().eq('id', meetingId).select('id')))
}
