import { createServiceClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function DELETE(request: Request) {
  try {
    const { taskId, isEventTask, unassignOnly } = await request.json()
    if (!taskId) return NextResponse.json({ error: 'Missing taskId' }, { status: 400 })

    const supabase = await createServiceClient()

    if (isEventTask && unassignOnly) {
      // User removing an event task from their view — just unassign, keep the task
      const { error } = await supabase.from('event_tasks').update({ assigned_to: null }).eq('id', taskId)
      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    } else {
      const table = isEventTask ? 'event_tasks' : 'tasks'
      const { error } = await supabase.from(table).delete().eq('id', taskId)
      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch {
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  try {
    const { taskId, isEventTask, ...updates } = await request.json()
    if (!taskId) return NextResponse.json({ error: 'Missing taskId' }, { status: 400 })

    const supabase = await createServiceClient()
    const table = isEventTask ? 'event_tasks' : 'tasks'
    const { error } = await supabase.from(table).update(updates).eq('id', taskId)

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ success: true })
  } catch {
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}
