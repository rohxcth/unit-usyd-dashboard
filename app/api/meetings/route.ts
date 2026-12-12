import { createServiceClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function POST(request: Request) {
  try {
    const { title, meeting_date, meeting_time, location, agenda, created_by } = await request.json()
    if (!title || !meeting_date) return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    const supabase = createServiceClient()
    const { data, error } = await supabase.from('meetings').insert({ title, meeting_date, meeting_time: meeting_time || null, location: location || null, agenda: agenda || null, created_by }).select().single()
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ data })
  } catch (err) {
    console.error('[POST /api/meetings]', err)
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  try {
    const { meetingId } = await request.json()
    if (!meetingId) return NextResponse.json({ error: 'Missing meetingId' }, { status: 400 })

    const supabase = createServiceClient()
    const { error } = await supabase.from('meetings').delete().eq('id', meetingId)

    if (error) {
      console.error('[DELETE /api/meetings] error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }
    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('[DELETE /api/meetings] unexpected error:', err)
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}
