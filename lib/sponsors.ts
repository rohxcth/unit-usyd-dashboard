import { addDays, today } from './org'

export type SponsorStatus =
  | 'first_draft' | 'review_draft' | 'find_contact' | 'send_out'
  | 'sent_awaiting' | 'reviewing' | 'in_discussion' | 'signed' | 'invite' | 'declined'
export type SponsorList = 'new' | 'national' | 'existing'
export const CHAPTERS = ['USYD', 'UNSW', 'UQ', 'Unimelb', 'Monash'] as const
export type Chapter = (typeof CHAPTERS)[number]
export const HOME_CHAPTER: Chapter = 'USYD'

export interface Sponsor {
  id: string; name: string; status: SponsorStatus; category: string; list: SponsorList
  owner_id: string | null; owner?: { id: string; full_name: string; avatar_url: string | null } | null
  contact_name: string | null; contact_email: string | null; contact_notes: string | null
  follow_up_date: string | null; next_action: string | null; flag: string | null; priority: number | null
  prospectus_file: string | null; date_sent: string | null; sent_by: string | null
  package: string | null; prev_director: string | null; chapters: string | null; industry: string | null
  sponsors_fmaa: boolean | null; other_societies: string | null; logo_url: string | null
  /** The chapter that holds the partnership. The director is a name, as other chapters have no profiles here. */
  chapter: Chapter; chapter_director: string | null
  contract_status: string | null; invoice_status: string | null; payment_status: string | null
  last_activity: string | null; notes: string | null; created_at: string; updated_at: string
}
export interface SponsorLog { id: string; sponsor_id: string; author_id: string | null; author_label: string | null; body: string; created_at: string }

export const STAGE_CONFIG: Record<SponsorStatus, { label: string; badge: string; text: string }> = {
  first_draft: { label: '1 · First draft', badge: 'bg-slate-100', text: 'text-slate-600' },
  review_draft: { label: '2 · Review draft', badge: 'bg-[#FFF5D9]', text: 'text-[#9A6700]' },
  find_contact: { label: '3 · Find contact', badge: 'bg-orange-50', text: 'text-orange-700' },
  send_out: { label: '4 · Send out', badge: 'bg-[#E8F4FB]', text: 'text-[#0070A2]' },
  sent_awaiting: { label: 'Sent, awaiting reply', badge: 'bg-purple-50', text: 'text-purple-700' },
  reviewing: { label: 'Reviewing', badge: 'bg-[#FFF5D9]', text: 'text-[#9A6700]' },
  in_discussion: { label: 'In discussion', badge: 'bg-[#DCF5F1]', text: 'text-[#0B8468]' },
  signed: { label: 'Confirmed', badge: 'bg-[#DCF5F1]', text: 'text-[#0B8468]' },
  invite: { label: 'Invite to events', badge: 'bg-orange-50', text: 'text-orange-700' },
  declined: { label: 'Rejected', badge: 'bg-[#FFE0EB]', text: 'text-[#C42B2A]' },
}
export const PIPELINE_STAGES: SponsorStatus[] = ['first_draft', 'review_draft', 'find_contact', 'send_out', 'sent_awaiting', 'reviewing', 'in_discussion']
export const STAGE_ORDER: SponsorStatus[] = [...PIPELINE_STAGES, 'signed', 'invite', 'declined']
export type SponsorTab = 'signed' | 'pipeline' | 'outreach' | 'invites' | 'rejected'
/** Every stage belongs to exactly one tab on the sponsors page. */
export const SPONSOR_TABS: { key: SponsorTab; label: string; hint: string; stages: SponsorStatus[] }[] = [
  { key: 'signed', label: 'Confirmed', hint: 'Sponsors who have agreed to partner. Check the Contract column for signatures.', stages: ['signed'] },
  { key: 'pipeline', label: 'Pipeline', hint: 'Firms reviewing our offer or in discussion with us.', stages: ['reviewing', 'in_discussion'] },
  { key: 'outreach', label: 'Outreach', hint: 'Firms we have contacted without a reply yet, or are preparing to contact.', stages: ['first_draft', 'review_draft', 'find_contact', 'send_out', 'sent_awaiting'] },
  { key: 'invites', label: 'Invites', hint: 'Firms that are not sponsoring but may come to our events.', stages: ['invite'] },
  { key: 'rejected', label: 'Rejected', hint: 'Firms that said no.', stages: ['declined'] },
]
export const tabOf = (s: Pick<Sponsor, 'status'>): SponsorTab => SPONSOR_TABS.find((t) => t.stages.includes(s.status))?.key ?? 'outreach'
/** The first four steps create a task automatically for new and national firms. */
export const NEXT_STAGE: Partial<Record<SponsorStatus, SponsorStatus>> = {
  first_draft: 'review_draft', review_draft: 'find_contact', find_contact: 'send_out', send_out: 'sent_awaiting',
}
export const CATEGORIES = ['USYD', 'National', 'Not-Signed']
export const LISTS: [SponsorList, string][] = [['new', 'New (USYD)'], ['national', 'National'], ['existing', 'Existing sponsors']]
export const FLAGS: [string, string][] = [['newcontact', 'Need new contact'], ['replyneeded', 'Reply needed from us'], ['waiting', 'Waiting on them']]

export type SignedKey = 'contract_status' | 'invoice_status' | 'payment_status'
type Tone = 'good' | 'wait' | 'bad'
/** Progress after a firm says yes. Options run from least to most finished. */
export const SIGNED_FIELDS: { key: SignedKey; label: string; options: [string, string, Tone][] }[] = [
  { key: 'contract_status', label: 'Contract', options: [['to_confirm', 'To confirm', 'wait'], ['waiting', 'Awaiting signature', 'wait'], ['amending', 'Signed, amending', 'wait'], ['signed', 'Signed', 'good']] },
  { key: 'invoice_status', label: 'Invoice', options: [['to_confirm', 'To confirm', 'wait'], ['not_sent', 'Not sent', 'bad'], ['sent', 'Sent', 'good']] },
  { key: 'payment_status', label: 'Paid', options: [['to_confirm', 'To confirm', 'wait'], ['unpaid', 'Not yet', 'bad'], ['paid', 'Paid', 'good']] },
]
export const TONES: Record<Tone, string> = { good: 'bg-[#DCF5F1] text-[#0B8468]', wait: 'bg-[#FFF5D9] text-[#9A6700]', bad: 'bg-[#FFE0EB] text-[#C42B2A]' }

const FIRM_COLORS = [
  'bg-[#E8F4FB] text-[#0070A2]', 'bg-[#FFF5D9] text-[#9A6700]', 'bg-[#DCF5F1] text-[#0B8468]',
  'bg-[#FFE0EB] text-[#C42B2A]', 'bg-orange-50 text-orange-700', 'bg-purple-50 text-purple-700',
]
export const getFirmColor = (name: string) => FIRM_COLORS[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % FIRM_COLORS.length]
export function getFirmInitials(name: string) {
  const w = name.trim().split(/\s+/)
  return (w.length > 1 ? w[0][0] + w[1][0] : name.slice(0, 2)).toUpperCase()
}

type Follow = Pick<Sponsor, 'status' | 'follow_up_date' | 'flag' | 'next_action'>
/** Signed firms still need contracts, invoices and payments chased, so only rejected firms are closed. */
export const isClosed = (s: Pick<Sponsor, 'status'>) => s.status === 'declined'
export const followUpOverdue = (s: Follow) => !isClosed(s) && !!s.follow_up_date && s.follow_up_date < today()
export const followUpSoon = (s: Follow) => !isClosed(s) && !!s.follow_up_date && !followUpOverdue(s) && s.follow_up_date <= addDays(today(), 3)
export const needsActionToday = (s: Follow) => !isClosed(s) && ((!!s.follow_up_date && s.follow_up_date <= today()) || s.flag === 'replyneeded')
export const needsAttention = (s: Follow) => followUpOverdue(s) || (!!s.flag && !isClosed(s))
export const hasAction = (s: Follow) => !isClosed(s) && !!(s.next_action || s.follow_up_date || s.flag === 'replyneeded')
