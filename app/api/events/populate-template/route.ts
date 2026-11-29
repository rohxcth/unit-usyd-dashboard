import { createServiceClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import { addDays, format } from 'date-fns'

export async function POST(request: Request) {
  try {
    const { eventId, eventDate } = await request.json()
    const supabase = await createServiceClient()

    // Get all template tasks
    const { data: templates } = await supabase
      .from('event_template_tasks')
      .select('*')
      .order('order_index')

    if (!templates?.length) return NextResponse.json({ ok: true, created: 0 })

    const eventDateObj = new Date(eventDate)

    const eventTasks = templates.map((t) => ({
      event_id: eventId,
      template_task_id: t.id,
      portfolio: t.portfolio,
      action_item: t.action_item,
      action_details: t.action_details,
      deadline: format(addDays(eventDateObj, t.offset_days), 'yyyy-MM-dd'),
      status: 'not_started',
    }))

    const { data, error } = await supabase.from('event_tasks').insert(eventTasks)

    if (error) {
      console.error('Template populate error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ ok: true, created: eventTasks.length })
  } catch (err) {
    console.error('Populate template error:', err)
    return NextResponse.json({ error: 'Failed' }, { status: 500 })
  }
}
