import type { Event } from '@/types'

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
