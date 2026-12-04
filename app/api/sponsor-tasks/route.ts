import { createServiceClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const supabase = createServiceClient()
    const { data, error } = await supabase
      .from('sponsor_tasks')
      .insert(body)
      .select('*, assignee:profiles!sponsor_tasks_assigned_to_fkey(id,full_name,avatar_url)')
      .single()
    if (error) { console.error('[POST /api/sponsor-tasks]', error); return NextResponse.json({ error: error.message }, { status: 500 }) }
    return NextResponse.json({ task: data })
  } catch {
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  try {
    const { taskId, ...updates } = await request.json()
    if (!taskId) return NextResponse.json({ error: 'Missing taskId' }, { status: 400 })
    const supabase = createServiceClient()
    const { error } = await supabase
      .from('sponsor_tasks')
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq('id', taskId)
    if (error) { console.error('[PATCH /api/sponsor-tasks]', error); return NextResponse.json({ error: error.message }, { status: 500 }) }
    return NextResponse.json({ success: true })
  } catch {
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  try {
    const { taskId } = await request.json()
    if (!taskId) return NextResponse.json({ error: 'Missing taskId' }, { status: 400 })
    const supabase = createServiceClient()
    const { error } = await supabase.from('sponsor_tasks').delete().eq('id', taskId)
    if (error) { console.error('[DELETE /api/sponsor-tasks]', error); return NextResponse.json({ error: error.message }, { status: 500 }) }
    return NextResponse.json({ success: true })
  } catch {
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}
