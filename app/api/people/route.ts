import { createServiceClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function PATCH(request: Request) {
  try {
    const { profileId, ...updates } = await request.json()
    if (!profileId) return NextResponse.json({ error: 'Missing profileId' }, { status: 400 })

    const supabase = createServiceClient()
    const { error } = await supabase.from('profiles').update(updates).eq('id', profileId)

    if (error) {
      console.error('[PATCH /api/people] error:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }
    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('[PATCH /api/people] unexpected error:', err)
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}
