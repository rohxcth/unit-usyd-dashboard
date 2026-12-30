import { NextResponse } from 'next/server'
import { withUser } from '@/lib/route'
import { sendEventTaskAssignedEmail } from '@/lib/resend'
import { formatDate } from '@/lib/utils'

// Task and meeting emails are sent when they are created. This covers event checklist items.
export async function POST(request: Request) {
  const { type, eventTaskId } = await request.json()
  return withUser(async ({ supabase }) => {
    if (type === 'event_task_assigned' && eventTaskId) {
      const { data } = await supabase.from('event_tasks')
        .select('*, assignee:profiles!event_tasks_assigned_to_fkey(*), event:events(*)').eq('id', eventTaskId).single()
      if (data?.assignee?.email) {
        await sendEventTaskAssignedEmail(data.assignee.email, data.assignee.full_name ?? data.assignee.email,
          data.event?.name ?? 'Event', data.action_item, data.deadline ? formatDate(data.deadline) : null)
      }
    }
    return NextResponse.json({ ok: true })
  })
}
