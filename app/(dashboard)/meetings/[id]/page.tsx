import { notFound } from 'next/navigation'
import { loadSession, loadTasks } from '@/lib/session'
import { meetingGroupsFor } from '@/lib/org'
import { MeetingDetail } from './meeting-detail'
import type { Meeting } from '@/types'

export default async function MeetingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const session = await loadSession()
  const { data } = await session.supabase.from('meetings').select('*').eq('id', id).maybeSingle()
  if (!data) notFound()
  const meeting = data as Meeting
  const [tasks, { data: siblings }] = await Promise.all([
    loadTasks(session),
    session.supabase.from('meetings').select('id').eq('group_key', meeting.group_key).lte('meeting_date', meeting.meeting_date).neq('id', id),
  ])
  const earlier = new Set((siblings ?? []).map((m) => m.id))
  return (
    <MeetingDetail meeting={meeting} me={session.me} people={session.people}
      canEdit={meetingGroupsFor(session.me).includes(meeting.group_key)}
      tasks={tasks.filter((t) => t.meeting_id === id)}
      carried={tasks.filter((t) => t.meeting_id && earlier.has(t.meeting_id) && t.status !== 'completed')} />
  )
}
