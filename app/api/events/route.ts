import { createServiceClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function POST(request: Request) {
  try {
    const { name, event_date, location, created_by } = await request.json()
    if (!name || !event_date) return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    const supabase = createServiceClient()
    const { data, error } = await supabase.from('events').insert({ name, event_date, location: location || null, created_by }).select().single()
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ data })
  } catch (err) {
    console.error('[POST /api/events]', err)
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}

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
