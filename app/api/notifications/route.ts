import { createClient, createServiceClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import {
  sendTaskAssignedEmail, sendEventTaskAssignedEmail,
  sendMeetingCreatedEmail, sendApprovalRequestEmail,
} from '@/lib/resend'
import { formatDate } from '@/lib/utils'

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const supabase = await createServiceClient()

    if (body.type === 'task_assigned' && body.taskId) {
      const { data: task } = await supabase
        .from('tasks')
        .select('*, assignee:profiles!tasks_assigned_to_fkey(*), assigner:profiles!tasks_assigned_by_fkey(*)')
        .eq('id', body.taskId).single()

      if (task?.assignee?.email && task?.assigner?.full_name) {
        await sendTaskAssignedEmail(
          task.assignee.email,
          task.assignee.full_name ?? task.assignee.email,
          task.title,
          task.assigner.full_name,
          task.due_date ? formatDate(task.due_date) : null,
          task.notes,
        )
      }
    }

    if (body.type === 'event_task_assigned' && body.eventTaskId) {
      const { data: eventTask } = await supabase
        .from('event_tasks')
        .select('*, assignee:profiles!event_tasks_assigned_to_fkey(*), event:events(*)')
        .eq('id', body.eventTaskId).single()

      if (eventTask?.assignee?.email) {
        await sendEventTaskAssignedEmail(
          eventTask.assignee.email,
          eventTask.assignee.full_name ?? eventTask.assignee.email,
          eventTask.event?.name ?? 'Event',
          eventTask.action_item,
          eventTask.deadline ? formatDate(eventTask.deadline) : null,
        )
      }
    }

    if (body.type === 'meeting_created' && body.meetingId) {
      const { data: meeting } = await supabase
        .from('meetings')
        .select('*, creator:profiles!meetings_created_by_fkey(*)')
        .eq('id', body.meetingId).single()

      const { data: allMembers } = await supabase
        .from('profiles').select('email').eq('status', 'active').neq('id', meeting?.created_by ?? '')

      if (meeting && allMembers) {
        const emails = allMembers.map((m: { email: string }) => m.email).filter(Boolean)
        if (emails.length > 0) {
          await sendMeetingCreatedEmail(
            emails,
            (meeting.creator as { full_name: string | null })?.full_name ?? 'Someone',
            meeting.title,
            formatDate(meeting.meeting_date),
            meeting.location,
          )
        }
      }
    }

    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('Notification error:', err)
    return NextResponse.json({ error: 'Failed' }, { status: 500 })
  }
}
