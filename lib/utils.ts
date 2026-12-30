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
  marketing: { bg: 'bg-[#FFE0EB]', text: 'text-[#FF4B4A]', dot: 'bg-[#FF4B4A]' },
  sponsorship: { bg: 'bg-[#FFF5D9]', text: 'text-[#FFBB38]', dot: 'bg-[#FFBB38]' },
  events: { bg: 'bg-[#E8EDFF]', text: 'text-[#1814F3]', dot: 'bg-[#1814F3]' },
  publications: { bg: 'bg-[#DCF5F1]', text: 'text-[#16DBAA]', dot: 'bg-[#16DBAA]' },
  core: { bg: 'bg-[#E8EDFF]', text: 'text-[#718EBF]', dot: 'bg-[#718EBF]' },
}

export const STATUS_CONFIG: Record<TaskStatus, { label: string; bg: string; text: string }> = {
  not_started: { label: 'To do', bg: 'bg-[#F5F7FA]', text: 'text-[#5B76A6]' },
  in_progress: { label: 'In progress', bg: 'bg-[#E8F4FB]', text: 'text-[#0070A2]' },
  waiting: { label: 'Waiting on someone', bg: 'bg-[#FFF5D9]', text: 'text-[#9A6700]' },
  completed: { label: 'Done', bg: 'bg-[#DCF5F1]', text: 'text-[#0B8468]' },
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
