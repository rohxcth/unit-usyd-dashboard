import { createServiceClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function POST(request: Request) {
  try {
    const { title, notes, assigned_to, assigned_by, portfolio, due_date, status, is_private } = await request.json()
    if (!title || !assigned_to || !portfolio) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }
    const supabase = createServiceClient()
    const { data, error } = await supabase
      .from('tasks')
      .insert({ title, notes: notes || null, assigned_to, assigned_by, portfolio, due_date: due_date || null, status: status || 'not_started', is_private: is_private || false })
      .select('*, assignee:profiles!tasks_assigned_to_fkey(id,full_name,avatar_url,email,role), assigner:profiles!tasks_assigned_by_fkey(id,full_name,avatar_url)')
      .single()
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ data })
  } catch (err) {
    console.error('[POST /api/tasks]', err)
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  try {
    const { taskId, isEventTask, unassignOnly } = await request.json()
    if (!taskId) return NextResponse.json({ error: 'Missing taskId' }, { status: 400 })

    const supabase = createServiceClient()

    if (isEventTask && unassignOnly) {
      const { error } = await supabase.from('event_tasks').update({ assigned_to: null }).eq('id', taskId)
      if (error) {
        console.error('[DELETE /api/tasks] unassign error:', error)
        return NextResponse.json({ error: error.message }, { status: 500 })
      }
    } else {
      const table = isEventTask ? 'event_tasks' : 'tasks'
      const { error } = await supabase.from(table).delete().eq('id', taskId)
      if (error) {
        console.error(`[DELETE /api/tasks] delete ${table} error:`, error)
        return NextResponse.json({ error: error.message }, { status: 500 })
      }
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('[DELETE /api/tasks] unexpected error:', err)
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  try {
    const { taskId, isEventTask, ...updates } = await request.json()
    if (!taskId) return NextResponse.json({ error: 'Missing taskId' }, { status: 400 })

    const supabase = createServiceClient()
    const table = isEventTask ? 'event_tasks' : 'tasks'
    const { error } = await supabase.from(table).update(updates).eq('id', taskId)

    if (error) {
      console.error(`[PATCH /api/tasks] update ${table} error:`, error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }
    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('[PATCH /api/tasks] unexpected error:', err)
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}
