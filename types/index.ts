export type UserRole =
  | 'president'
  | 'vp_operations'
  | 'vp_externals'
  | 'vp_internals'
  | 'secretary'
  | 'treasurer'
  | 'marketing_director'
  | 'sponsorship_director'
  | 'events_director'
  | 'publications_director'
  | 'subcommittee'

export type Portfolio = 'marketing' | 'sponsorship' | 'events' | 'publications' | 'core'

export type TaskStatus = 'not_started' | 'in_progress' | 'waiting' | 'completed'

export type TaskPriority = 'high' | 'med' | 'low'

export type MeetingGroup = 'core' | 'sponsorship' | 'events' | 'operations'

export type UserStatus = 'pending' | 'active' | 'inactive'

export type TemplateBucket =
  | 'semester_week2'
  | 'weeks_7_prior'
  | 'weeks_5_prior'
  | 'weeks_4_prior'
  | 'weeks_3_5_prior'
  | 'weeks_3_prior'
  | 'weeks_2_prior'
  | 'days_10_prior'
  | 'week_1_prior' | 'days_6_5_prior' | 'days_4_prior' | 'days_3_prior' | 'days_2_prior'
  | 'day_1_prior'
  | 'day_of'
  | 'day_1_post'
  | 'days_3_post'
  | 'days_5_post'
  | 'days_7_post'

export interface Profile {
  id: string
  full_name: string | null
  email: string
  avatar_url: string | null
  role: UserRole | null
  portfolio: Portfolio | null
  status: UserStatus
  extra_access?: string[]
  requested_role?: UserRole | null
  created_at: string
  updated_at: string
}

export interface Task {
  id: string
  title: string
  notes: string | null
  assigned_to: string | null
  assigned_by: string | null
  portfolio: Portfolio
  event_id: string | null
  due_date: string | null
  status: TaskStatus
  is_private: boolean
  assignee_ids: string[]
  assignee_groups: string[]
  priority: TaskPriority
  done_on: string | null
  meeting_id: string | null
  sponsor_id: string | null
  pipeline_stage: string | null
  from_action: string | null
  last_update: string | null
  last_update_by: string | null
  sponsor?: { id: string; name: string } | null
  meeting?: { id: string; title: string; meeting_date: string } | null
  // Event checklist items are shown alongside normal tasks
  event?: { id: string; name: string } | null
  is_event_task?: boolean
  created_at: string
  updated_at: string
  assignee?: Profile
  assigner?: Profile
}

export interface Event {
  id: string
  name: string
  event_date: string
  event_time: string | null
  location: string | null
  description: string | null
  created_by: string | null
  created_at: string
  updated_at: string
  tracker: boolean
  screened: boolean
  room_booking: boolean
  catering: boolean
  payment: boolean
  has_sponsors: boolean
  rego_close: string | null
  semester_start: string | null
  tbc: boolean
  category: 'recruiting' | 'social' | 'professional' | null
  event_type: string | null
  end_time: string | null
  format: string | null
  cohost: string | null
  audience: string | null
  capacity: number | null
  venue_status: 'none' | 'enquired' | 'booked'
  venue_notes: string | null
  catering_notes: string | null
  lead_ids: string[]
  notes: string | null
  creator?: Profile
  event_tasks?: EventTask[]
}

export interface EventTemplateTask {
  id: string
  bucket: TemplateBucket
  offset_days: number
  portfolio: Portfolio
  action_item: string
  action_details: string | null
  order_index: number
  needs: string[]
  due_rule: 'event' | 'rego' | 'semester'
  created_at: string
}

export interface EventTask {
  id: string
  event_id: string
  template_task_id: string | null
  bucket: TemplateBucket | null
  due_rule: string | null
  portfolio: Portfolio
  action_item: string
  action_details: string | null
  deadline: string | null
  assigned_to: string | null
  status: TaskStatus
  created_at: string
  updated_at: string
  assignee?: Profile
}

export interface TaskComment {
  id: string
  task_id: string
  author_id: string | null
  body: string
  created_at: string
}

export interface Meeting {
  id: string
  title: string
  group_key: MeetingGroup
  attendee_ids: string[]
  meeting_date: string
  meeting_time: string | null
  location: string | null
  agenda: string | null
  notes: string | null
  created_by: string | null
  created_at: string
  updated_at: string
  creator?: Profile
  attendees?: MeetingAttendee[]
}

export interface MeetingAttendee {
  meeting_id: string
  user_id: string
  rsvp: 'yes' | 'no' | 'maybe' | 'pending'
  profile?: Profile
}

export interface CalendarEvent {
  id: string
  title: string
  event_date: string
  event_time: string | null
  kind: 'key' | 'usyd' | 'national' | 'meeting'
  description: string | null
  chapter: string | null
  audience: string | null
  venue: string | null
  tbc: boolean
  created_by: string | null
  google_event_id: string | null
  created_at: string
}

export interface ApprovalRequest {
  id: string
  user_id: string
  status: 'pending' | 'approved' | 'rejected'
  reviewed_by: string | null
  reviewed_at: string | null
  created_at: string
  profile?: Profile
}

export interface Notification {
  id: string
  user_id: string
  type: string
  title: string
  message: string | null
  read: boolean
  created_at: string
}

// Role helpers
export const CORE_ROLES: UserRole[] = [
  'president',
  'vp_operations',
  'vp_externals',
  'vp_internals',
  'secretary',
  'treasurer',
]

export const DIRECTOR_ROLES: UserRole[] = [
  'marketing_director',
  'sponsorship_director',
  'events_director',
  'publications_director',
]

export const ROLE_LABELS: Record<UserRole, string> = {
  president: 'President',
  vp_operations: 'VP Operations',
  vp_externals: 'VP Externals',
  vp_internals: 'VP Internals',
  secretary: 'Secretary',
  treasurer: 'Treasurer',
  marketing_director: 'Marketing Director',
  sponsorship_director: 'Sponsorship Director',
  events_director: 'Events Director',
  publications_director: 'Publications Director',
  subcommittee: 'Subcommittee',
}

export const PORTFOLIO_LABELS: Record<Portfolio, string> = {
  marketing: 'Marketing',
  sponsorship: 'Sponsorship',
  events: 'Events',
  publications: 'Publications',
  core: 'Core',
}

export const ROLE_PORTFOLIO_MAP: Partial<Record<UserRole, Portfolio>> = {
  marketing_director: 'marketing',
  sponsorship_director: 'sponsorship',
  events_director: 'events',
  publications_director: 'publications',
  president: 'core',
  vp_operations: 'core',
  vp_externals: 'core',
  vp_internals: 'core',
  secretary: 'core',
  treasurer: 'core',
}

export const BUCKET_LABELS: Record<TemplateBucket, string> = {
  semester_week2: 'By Week 1 of Semester',
  weeks_7_prior: '7 Weeks Prior',
  weeks_5_prior: '5 Weeks Prior',
  weeks_4_prior: '4 Weeks Prior',
  weeks_3_5_prior: '3.5 Weeks Prior',
  weeks_3_prior: '3 Weeks Prior',
  weeks_2_prior: '2 Weeks Prior',
  days_10_prior: '1.5 Weeks Prior (10 days)',
  week_1_prior: '1 Week Prior',
  days_6_5_prior: '6 to 5 Days Prior',
  days_4_prior: '4 Days Prior',
  days_3_prior: '3 Days Prior',
  days_2_prior: '2 Days Prior',
  day_1_prior: '1 Day Prior',
  day_of: 'Day of Event',
  day_1_post: '1 Day Post',
  days_3_post: '3 Days Post',
  days_5_post: '5 Days Post',
  days_7_post: '7 Days Post',
}

export const BUCKET_OFFSETS: Record<TemplateBucket, number> = {
  semester_week2: -60,
  weeks_7_prior: -49,
  weeks_5_prior: -35,
  weeks_4_prior: -28,
  weeks_3_5_prior: -25,
  weeks_3_prior: -21,
  weeks_2_prior: -14,
  days_10_prior: -10,
  week_1_prior: -7,
  days_6_5_prior: -5,
  days_4_prior: -4,
  days_3_prior: -3,
  days_2_prior: -2,
  day_1_prior: -1,
  day_of: 0,
  day_1_post: 1,
  days_3_post: 3,
  days_5_post: 5,
  days_7_post: 7,
}

export function isCore(role: UserRole | null | undefined): boolean {
  if (!role) return false
  return CORE_ROLES.includes(role)
}

export function isDirector(role: UserRole | null | undefined): boolean {
  if (!role) return false
  return DIRECTOR_ROLES.includes(role)
}

export function canAssignTasks(role: UserRole | null | undefined): boolean {
  return isCore(role) || isDirector(role)
}
