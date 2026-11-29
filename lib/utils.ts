import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { format, formatDistanceToNow, isPast, isToday, isTomorrow, addDays } from 'date-fns'
import { Portfolio, TaskStatus, UserRole, PORTFOLIO_LABELS, ROLE_LABELS } from '@/types'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatDate(date: string | Date) {
  return format(new Date(date), 'dd MMM yyyy')
}

export function formatDateTime(date: string | Date) {
  return format(new Date(date), 'dd MMM yyyy, h:mm a')
}

export function formatRelative(date: string | Date) {
  return formatDistanceToNow(new Date(date), { addSuffix: true })
}

export function getDueDateLabel(date: string | null): { label: string; variant: 'default' | 'warning' | 'danger' | 'success' } {
  if (!date) return { label: 'No due date', variant: 'default' }
  const d = new Date(date)
  if (isPast(d) && !isToday(d)) return { label: `Overdue · ${formatDate(date)}`, variant: 'danger' }
  if (isToday(d)) return { label: 'Due today', variant: 'warning' }
  if (isTomorrow(d)) return { label: 'Due tomorrow', variant: 'warning' }
  return { label: `Due ${formatDate(date)}`, variant: 'default' }
}

export function calculateDeadline(eventDate: string, offsetDays: number): string {
  const d = addDays(new Date(eventDate), offsetDays)
  return format(d, 'yyyy-MM-dd')
}

export const PORTFOLIO_COLORS: Record<Portfolio, { bg: string; text: string; dot: string }> = {
  marketing: { bg: 'bg-pink-50', text: 'text-pink-700', dot: 'bg-pink-400' },
  sponsorship: { bg: 'bg-amber-50', text: 'text-amber-700', dot: 'bg-amber-400' },
  events: { bg: 'bg-violet-50', text: 'text-violet-700', dot: 'bg-violet-400' },
  publications: { bg: 'bg-emerald-50', text: 'text-emerald-700', dot: 'bg-emerald-400' },
  core: { bg: 'bg-blue-50', text: 'text-blue-700', dot: 'bg-blue-400' },
}

export const STATUS_CONFIG: Record<TaskStatus, { label: string; bg: string; text: string }> = {
  not_started: { label: 'Not Started', bg: 'bg-gray-100', text: 'text-gray-600' },
  in_progress: { label: 'In Progress', bg: 'bg-blue-100', text: 'text-blue-700' },
  completed: { label: 'Completed', bg: 'bg-green-100', text: 'text-green-700' },
}

export function getInitials(name: string | null | undefined): string {
  if (!name) return '?'
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)
}

const IT_EMAIL = 'rohithsrn1@gmail.com'

export function getRoleLabel(role: UserRole | null | undefined, email?: string | null): string {
  if (!role) return 'No role'
  if (email === IT_EMAIL) return 'IT'
  return ROLE_LABELS[role] ?? role
}

export function getPortfolioLabel(portfolio: Portfolio | null | undefined): string {
  if (!portfolio) return 'None'
  return PORTFOLIO_LABELS[portfolio] ?? portfolio
}
