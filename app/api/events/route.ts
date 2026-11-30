import { createServiceClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function DELETE(request: Request) {
  try {
    const { eventId, taskId } = await request.json()
    const supabase = await createServiceClient()

    if (taskId) {
      // Delete an individual event task
      const { error } = await supabase.from('event_tasks').delete().eq('id', taskId)
      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    } else if (eventId) {
      // Delete all event tasks first, then the event
      await supabase.from('event_tasks').delete().eq('event_id', eventId)
      const { error } = await supabase.from('events').delete().eq('id', eventId)
      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    } else {
      return NextResponse.json({ error: 'Missing eventId or taskId' }, { status: 400 })
    }

    return NextResponse.json({ success: true })
  } catch {
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  try {
    const { taskId, ...updates } = await request.json()
    if (!taskId) return NextResponse.json({ error: 'Missing taskId' }, { status: 400 })

    const supabase = await createServiceClient()
    const { error } = await supabase.from('event_tasks').update(updates).eq('id', taskId)

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ success: true })
  } catch {
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}
