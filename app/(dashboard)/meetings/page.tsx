import { MeetingList, NewMeeting } from '@/components/meetings/meeting-list'
import { loadSession, loadTasks } from '@/lib/session'
import { meetingGroupsFor, meetingMembers } from '@/lib/org'
import type { Meeting } from '@/types'

export default async function MeetingsPage() {
  const session = await loadSession()
  const [{ data }, tasks] = await Promise.all([session.supabase.from('meetings').select('*'), loadTasks(session)])
  const meetings = (data ?? []) as Meeting[]
  // Meetings you're listed in, or your group's meetings when no attendees were recorded.
  const mine = meetings.filter((m) => m.attendee_ids.length
    ? m.attendee_ids.includes(session.me.id)
    : meetingMembers(m.group_key, session.people).some((p) => p.id === session.me.id))
  return (
    <div className="space-y-5">
      <NewMeeting groups={meetingGroupsFor(session.me)} people={session.people} meetings={meetings} />
      <MeetingList meetings={mine} tasks={tasks} empty="You're not in any meetings yet. They'll appear here once one is set up in your group." />
    </div>
  )
}
