'use client'
import { usePathname } from 'next/navigation'

const SECTION_LABELS: Record<string, string> = {
  '/': 'Dashboard',
  '/tasks': 'Tasks',
  '/events': 'Events',
  '/meetings': 'Meetings',
  '/calendar': 'Calendar',
  '/people': 'People',
  '/sponsors/tracker': 'Progress Tracker',
  '/sponsors': 'Sponsors',
  '/portfolios/sponsorship': 'Sponsorship portfolio',
  '/portfolios/events': 'Events portfolio',
  '/portfolios/operations': 'Operations portfolio',
  '/portfolios/treasurer': 'Treasurer',
  '/portfolios/secretary': 'Secretary',
  '/portfolios/core': 'Core exec meetings',
  '/portfolios': 'All portfolios',
  '/settings': 'Settings',
}

function getSectionLabel(pathname: string): string {
  if (SECTION_LABELS[pathname]) return SECTION_LABELS[pathname]
  for (const [key, label] of Object.entries(SECTION_LABELS)) {
    if (key !== '/' && pathname.startsWith(key)) return label
  }
  return 'UNIT USYD'
}

export function TopBanner() {
  const pathname = usePathname()
  const section = getSectionLabel(pathname)

  return (
    <div
      className="w-full px-6 sm:px-8 flex items-center bg-white border-b border-[#E2EBF4]"
      style={{ minHeight: 90 }}
    >
      <h1
        className="text-xl sm:text-2xl font-bold text-[#1A2B3C] tracking-tight"
        style={{ fontFamily: 'var(--font-heading)' }}
      >
        {section}
      </h1>
    </div>
  )
}
