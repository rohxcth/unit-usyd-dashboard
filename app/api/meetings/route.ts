import { createServiceClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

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
