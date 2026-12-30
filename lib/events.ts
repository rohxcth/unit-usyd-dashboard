import type { Event, Portfolio, TaskStatus } from '@/types'

export type Category = NonNullable<Event['category']>
/** What an event is for. Each has one colour everywhere it appears. */
export const CATEGORIES: Record<Category, { label: string; fill: string; soft: string; edge: string; ring: string }> = {
  recruiting: { label: 'Subcom recruiting', fill: 'bg-violet-fill text-white', soft: 'bg-violet-soft text-violet', edge: 'border-l-violet-fill', ring: 'border-violet-fill' },
  social: { label: 'Social', fill: 'bg-amber text-ink', soft: 'bg-warn-soft text-warn', edge: 'border-l-amber', ring: 'border-amber' },
  professional: { label: 'Professional', fill: 'bg-brand text-white', soft: 'bg-tint text-navy', edge: 'border-l-brand', ring: 'border-brand' },
}
export const CATEGORY_KEYS = Object.keys(CATEGORIES) as Category[]

/** Same scheme as the tracker spreadsheet: Events orange, Marketing green, Sponsorship purple. */
export const TEAM_FILL: Record<Portfolio, string> = {
  events: 'bg-amber text-ink', marketing: 'bg-good-fill text-white', sponsorship: 'bg-violet-fill text-white', publications: 'bg-aqua text-ink', core: 'bg-navy text-white',
}
/** Also from the spreadsheet: red not started, yellow in progress, green done. */
export const PROGRESS: Record<TaskStatus, string> = {
  not_started: 'bg-bad-soft text-bad', in_progress: 'bg-warn-soft text-warn', waiting: 'bg-tint text-navy', completed: 'bg-good-soft text-good',
}

/** The tracker's switches, in the order they appear in the spreadsheet. */
export const SWITCHES: { key: 'screened' | 'room_booking' | 'catering' | 'payment' | 'has_sponsors'; label: string; hint: string }[] = [
  { key: 'screened', label: 'Screened event', hint: 'Adds the rego close, application reviews, three acceptance rounds and rejection emails. Off: a 4 day rego check and a 3 day reminder instead.' },
  { key: 'room_booking', label: 'Room booking', hint: 'Adds Book room.' },
  { key: 'catering', label: 'Catering', hint: 'Adds Order catering and Buy water.' },
  { key: 'payment', label: 'Paid event', hint: 'Adds the Jotform paid subscription, the downgrade afterwards and, if screened, deposit refunds.' },
  { key: 'has_sponsors', label: 'Sponsors attending', hint: 'Adds sponsor outreach, rep intros, structured Q&A, gifts and thank you emails.' },
]
/** Values the template can depend on. */
export const NEEDS: [string, string][] = [['', 'Every event'], ['screened', 'Screened events'], ['unscreened', 'Events without screening'], ['room', 'Events with a room booking'],
  ['catering', 'Events with catering'], ['payment', 'Paid events'], ['sponsors', 'Events with sponsors']]

export const EVENT_TYPES = ['Panel & Networking', 'Firm event', 'Competition', 'Workshop', 'Coffee chat', 'Social', 'Internal', 'Stall']
export const VENUE_STATUS: Record<Event['venue_status'], string> = { none: 'Not booked', enquired: 'Enquired', booked: 'Booked' }
export const FIRM_STATUS = { to_invite: 'To invite', invited: 'Invited', confirmed: 'Confirmed', declined: 'Declined' } as const

export interface EventFirm { id: string; sponsor_id: string | null; firm: string; status: keyof typeof FIRM_STATUS; reps: string | null; note: string | null }
export interface BudgetLine { id: string; item: string; kind: 'cost' | 'income'; amount: number; note: string | null }

/** 2027 teaching weeks, from the USYD Key Dates sheet of the national calendar. [first Monday, first week number, last week number] */
const WEEKS: [string, string, number, number][] = [
  ['S1', '2027-02-22', 1, 5], ['S1', '2027-04-05', 6, 13], ['S2', '2027-08-02', 1, 8], ['S2', '2027-10-04', 9, 13]]
export function teachingWeek(date: string): string | null {
  for (const [sem, monday, from, to] of WEEKS) {
    const w = Math.floor((Date.parse(date) - Date.parse(monday)) / 604800000)
    if (w >= 0 && w <= to - from) return `${sem} Week ${from + w}`
  }
  return date >= '2027-02-15' && date < '2027-02-22' ? 'O-Week' : null
}
export const semesterStart = (date: string) => (date >= '2027-01-01' && date < '2027-07-01' ? '2027-02-22' : date >= '2027-07-01' && date < '2028-01-01' ? '2027-08-02' : '')
export const money = (n: number) => n.toLocaleString('en-AU', { style: 'currency', currency: 'AUD', maximumFractionDigits: n % 1 ? 2 : 0 })
