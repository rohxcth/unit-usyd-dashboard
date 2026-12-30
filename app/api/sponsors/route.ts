import { fail, pick, result, withUser } from '@/lib/route'

const FIELDS = ['name', 'category', 'list', 'owner_id', 'contact_name', 'contact_email', 'contact_notes', 'follow_up_date',
  'next_action', 'flag', 'priority', 'prospectus_file', 'date_sent', 'sent_by', 'package', 'prev_director', 'chapters', 'chapter', 'chapter_director',
  'industry', 'sponsors_fmaa', 'other_societies', 'logo_url', 'notes', 'contract_status', 'invoice_status', 'payment_status', 'chased_on', 'new_contact_reason']

/** Where a new firm can start. Anything else begins at the first draft. */
const START = ['first_draft', 'signed', 'invite']

export async function POST(request: Request) {
  const body = await request.json()
  if (!body.name?.trim()) return fail('Give the firm a name')
  return withUser(async ({ supabase }) =>
    result(await supabase.from('sponsors').insert({ ...pick(body, FIELDS), status: START.includes(body.status) ? body.status : 'first_draft' }).select('id')))
}

export async function PATCH(request: Request) {
  const { sponsorId, ...body } = await request.json()
  if (!sponsorId) return fail('Missing sponsorId')
  return withUser(async ({ supabase }) => result(await supabase.from('sponsors')
    .update({ ...pick(body, [...FIELDS, 'status']), updated_at: new Date().toISOString() }).eq('id', sponsorId).select('id')))
}

export async function DELETE(request: Request) {
  const { sponsorId } = await request.json()
  if (!sponsorId) return fail('Missing sponsorId')
  return withUser(async ({ supabase }) => result(await supabase.from('sponsors').delete().eq('id', sponsorId).select('id')))
}
