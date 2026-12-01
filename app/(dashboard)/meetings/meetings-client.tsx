'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Plus, MapPin, Clock, CalendarDays, ChevronDown, ChevronUp, Trash2, AlertTriangle } from 'lucide-react'
import { formatDate, getInitials, getRoleLabel } from '@/lib/utils'
import type { Meeting, Profile } from '@/types'
import { format, isPast } from 'date-fns'

export function MeetingsClient({ initialMeetings, members, currentProfile }: {
  initialMeetings: Meeting[]; members: Profile[]; currentProfile: Profile
}) {
  const supabase = createClient()
  const router = useRouter()
  const [meetings, setMeetings] = useState<Meeting[]>(initialMeetings)
  const [showCreate, setShowCreate] = useState(false)
  const [creating, setCreating] = useState(false)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [form, setForm] = useState({ title: '', meeting_date: '', meeting_time: '', location: '', agenda: '' })

  const upcoming = meetings.filter((m) => !isPast(new Date(m.meeting_date)) || format(new Date(m.meeting_date), 'yyyy-MM-dd') === format(new Date(), 'yyyy-MM-dd'))
  const past = meetings.filter((m) => isPast(new Date(m.meeting_date)) && format(new Date(m.meeting_date), 'yyyy-MM-dd') !== format(new Date(), 'yyyy-MM-dd'))

  async function createMeeting(e: React.FormEvent) {
    e.preventDefault()
    if (!form.title || !form.meeting_date) return
    setCreating(true)
    const { data } = await supabase.from('meetings').insert({
      title: form.title,
      meeting_date: form.meeting_date,
      meeting_time: form.meeting_time || null,
      location: form.location || null,
      agenda: form.agenda || null,
      created_by: currentProfile.id,
    }).select('*, creator:profiles!meetings_created_by_fkey(id,full_name,avatar_url)').single()

    if (data) {
      setMeetings((prev) => [data as Meeting, ...prev])
      await fetch('/api/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'meeting_created', meetingId: data.id }),
      })
      setForm({ title: '', meeting_date: '', meeting_time: '', location: '', agenda: '' })
      setShowCreate(false)
    }
    setCreating(false)
  }

  async function deleteMeeting(id: string) {
    const res = await fetch('/api/meetings', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ meetingId: id }),
    })
    if (res.ok) {
      setMeetings((prev) => prev.filter((m) => m.id !== id))
      router.refresh()
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#343C6A]">Meetings</h1>
          <p className="text-sm text-[#718EBF] mt-0.5">{meetings.length} total</p>
        </div>
        <Button onClick={() => setShowCreate(true)} className="gap-2">
          <Plus className="h-4 w-4" /> New meeting
        </Button>
      </div>

      {upcoming.length > 0 && (
        <div>
          <h2 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">Upcoming</h2>
          <div className="space-y-3">
            {upcoming.map((m) => <MeetingRow key={m.id} meeting={m} expanded={expandedId === m.id} onToggle={() => setExpandedId(expandedId === m.id ? null : m.id)} members={members} onDelete={deleteMeeting} />)}
          </div>
        </div>
      )}

      {past.length > 0 && (
        <div>
          <h2 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">Past</h2>
          <div className="space-y-3">
            {past.map((m) => <MeetingRow key={m.id} meeting={m} expanded={expandedId === m.id} onToggle={() => setExpandedId(expandedId === m.id ? null : m.id)} members={members} onDelete={deleteMeeting} past />)}
          </div>
        </div>
      )}

      {meetings.length === 0 && (
        <div className="text-center py-16 text-[#718EBF]">
          <CalendarDays className="h-10 w-10 mx-auto mb-3 text-slate-200" />
          <p className="font-medium">No meetings yet</p>
          <p className="text-sm mt-1">Schedule the first meeting</p>
        </div>
      )}

      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Schedule meeting</DialogTitle></DialogHeader>
          <form onSubmit={createMeeting} className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Title *</label>
              <Input placeholder="e.g. Weekly exec standup" value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Date *</label>
                <Input type="date" value={form.meeting_date} onChange={(e) => setForm((p) => ({ ...p, meeting_date: e.target.value }))} required />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Time</label>
                <Input type="time" value={form.meeting_time} onChange={(e) => setForm((p) => ({ ...p, meeting_time: e.target.value }))} />
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Location</label>
              <Input placeholder="e.g. Zoom / Fisher Library" value={form.location} onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))} />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 block">Agenda</label>
              <Textarea placeholder="What's on the agenda..." value={form.agenda} onChange={(e) => setForm((p) => ({ ...p, agenda: e.target.value }))} rows={3} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
              <Button type="submit" disabled={creating || !form.title || !form.meeting_date}>
                {creating ? 'Scheduling...' : 'Schedule meeting'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function MeetingRow({ meeting, expanded, onToggle, members, past, onDelete }: {
  meeting: Meeting; expanded: boolean; onToggle: () => void; members: Profile[]; past?: boolean; onDelete: (id: string) => void
}) {
  const [confirmDelete, setConfirmDelete] = useState(false)

  return (
    <>
      <Card className={past ? 'opacity-70' : ''}>
        <button className="w-full text-left p-4" onClick={onToggle}>
          <div className="flex items-center gap-4">
            <div className={`text-center px-3 py-2 rounded-xl min-w-[52px] ${past ? 'bg-[#F5F7FA]' : 'bg-[#E8EDFF]'}`}>
              <div className="text-xs font-semibold text-[#718EBF] uppercase">{format(new Date(meeting.meeting_date), 'MMM')}</div>
              <div className={`text-xl font-bold leading-tight ${past ? 'text-slate-400' : 'text-[#1814F3]'}`}>{format(new Date(meeting.meeting_date), 'd')}</div>
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-[#343C6A]">{meeting.title}</div>
              <div className="flex items-center gap-3 mt-1 flex-wrap">
                {meeting.meeting_time && (
                  <span className="text-xs text-[#718EBF] flex items-center gap-1">
                    <Clock className="h-3 w-3" />{meeting.meeting_time}
                  </span>
                )}
                {meeting.location && (
                  <span className="text-xs text-[#718EBF] flex items-center gap-1">
                    <MapPin className="h-3 w-3" />{meeting.location}
                  </span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              {meeting.creator && (
                <Avatar className="h-6 w-6">
                  <AvatarImage src={(meeting.creator as Profile).avatar_url ?? undefined} />
                  <AvatarFallback className="text-xs">{getInitials((meeting.creator as Profile).full_name)}</AvatarFallback>
                </Avatar>
              )}
              <button
                onClick={(e) => { e.stopPropagation(); setConfirmDelete(true) }}
                className="p-1 text-slate-200 hover:text-[#FF4B4A] transition-colors rounded"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
              {expanded ? <ChevronUp className="h-4 w-4 text-slate-400" /> : <ChevronDown className="h-4 w-4 text-slate-400" />}
            </div>
          </div>
        </button>
        {expanded && meeting.agenda && (
          <div className="px-4 pb-4 border-t border-slate-50">
            <div className="pt-3">
              <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Agenda</div>
              <p className="text-sm text-[#718EBF] whitespace-pre-wrap">{meeting.agenda}</p>
            </div>
          </div>
        )}
      </Card>

      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <div className="flex items-center gap-3 mb-1">
              <div className="rounded-full bg-[#FFE0EB] p-2">
                <AlertTriangle className="h-5 w-5 text-[#FF4B4A]" />
              </div>
              <DialogTitle>Delete meeting?</DialogTitle>
            </div>
          </DialogHeader>
          <p className="text-sm text-[#718EBF]">
            &ldquo;{meeting.title}&rdquo; will be permanently deleted.
          </p>
          <DialogFooter className="mt-2">
            <Button variant="outline" onClick={() => setConfirmDelete(false)}>Cancel</Button>
            <Button
              className="bg-[#FF4B4A] hover:bg-[#e63e3d] text-white"
              onClick={() => { setConfirmDelete(false); onDelete(meeting.id) }}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
