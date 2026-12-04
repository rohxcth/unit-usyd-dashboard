import { createServiceClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const supabase = createServiceClient()
    const { data, error } = await supabase
      .from('sponsors')
      .insert(body)
      .select('*, owner:profiles!sponsors_owner_id_fkey(id,full_name,avatar_url)')
      .single()
    if (error) { console.error('[POST /api/sponsors]', error); return NextResponse.json({ error: error.message }, { status: 500 }) }
    return NextResponse.json({ sponsor: data })
  } catch (err) {
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  try {
    const { sponsorId, ...updates } = await request.json()
    if (!sponsorId) return NextResponse.json({ error: 'Missing sponsorId' }, { status: 400 })
    const supabase = createServiceClient()
    const { error } = await supabase.from('sponsors').update({ ...updates, updated_at: new Date().toISOString() }).eq('id', sponsorId)
    if (error) { console.error('[PATCH /api/sponsors]', error); return NextResponse.json({ error: error.message }, { status: 500 }) }
    return NextResponse.json({ success: true })
  } catch (err) {
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  try {
    const { sponsorId } = await request.json()
    if (!sponsorId) return NextResponse.json({ error: 'Missing sponsorId' }, { status: 400 })
    const supabase = createServiceClient()
    const { error } = await supabase.from('sponsors').delete().eq('id', sponsorId)
    if (error) { console.error('[DELETE /api/sponsors]', error); return NextResponse.json({ error: error.message }, { status: 500 }) }
    return NextResponse.json({ success: true })
  } catch (err) {
    return NextResponse.json({ error: 'Server error' }, { status: 500 })
  }
}
