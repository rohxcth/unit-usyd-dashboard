import { createServiceClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function DELETE(request: Request) {
  try {
    const { eventId, taskId } = await request.json()
    const supabase = createServiceClient()

    if (taskId) {
      const { error } = await supabase.from('event_tasks').delete().eq('id', taskId)
      if (error) {
        console.error('[DELETE /api/events] delete event_task error:', error)
        return NextResponse.json({ error: error.message }, { status: 500 })
      }
    } else if (eventId) {
      await supabase.from('event_tasks').delete().eq('event_id', eventId)
      const { error } = await supabase.from('events').delete().eq('id', eventId)
      if (error) {
        console.error('[DELETE /api/events] delete event error:', error)
        return NextResponse.json({ error: error.message }, { status: 500 })
      }
    } else {
      return NextResponse.json({ error: 'Missing eventId or taskId' }, { status: 400 })
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('[DELETE /api/events] unexpected error:', err)
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  try {
    const { taskId, eventId, ...updates } = await request.json()
    const supabase = createServiceClient()

    if (taskId) {
      const { error } = await supabase.from('event_tasks').update(updates).eq('id', taskId)
      if (error) {
        console.error('[PATCH /api/events] update event_task error:', error)
        return NextResponse.json({ error: error.message }, { status: 500 })
      }
    } else if (eventId) {
      const { error } = await supabase.from('events').update(updates).eq('id', eventId)
      if (error) {
        console.error('[PATCH /api/events] update event error:', error)
        return NextResponse.json({ error: error.message }, { status: 500 })
      }
    } else {
      return NextResponse.json({ error: 'Missing taskId or eventId' }, { status: 400 })
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('[PATCH /api/events] unexpected error:', err)
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}
