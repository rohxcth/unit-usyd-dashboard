import * as React from 'react'
import { cn } from '@/lib/utils'

export function NativeSelect({ className, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cn('h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-[#343C6A] shadow-sm focus:outline-none focus:ring-2 focus:ring-[#0070A2] disabled:opacity-60', className)} {...props} />
}

export function Segmented<T extends string>({ options, value, onChange, label, size = 'sm' }: {
  options: [T, string][]; value: T; onChange: (v: T) => void; label: string; size?: 'sm' | 'lg'
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex flex-wrap rounded-lg bg-[#EEF3F8] p-0.5">
      {options.map(([v, l]) => (
        <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}
          className={cn('rounded-md font-semibold transition-colors', size === 'lg' ? 'px-2 py-1.5 text-[13px] sm:px-4 sm:text-sm' : 'px-3 py-1 text-xs', value === v ? 'bg-white text-[#0070A2] shadow-sm' : 'text-[#5B76A6] hover:text-[#343C6A]')}>
          {l}
        </button>
      ))}
    </div>
  )
}

/** Asks for a second click instead of opening a dialog. */
export function ConfirmButton({ label, onConfirm, className }: { label: string; onConfirm: () => void; className?: string }) {
  const [armed, setArmed] = React.useState(false)
  React.useEffect(() => {
    if (!armed) return
    const t = setTimeout(() => setArmed(false), 3000)
    return () => clearTimeout(t)
  }, [armed])
  return (
    <button type="button" onClick={() => (armed ? onConfirm() : setArmed(true))}
      className={cn('rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors', armed ? 'bg-red-500 text-white' : 'text-[#C42B2A] hover:bg-[#FFE0EB]', className)}>
      {armed ? 'Click again to confirm' : label}
    </button>
  )
}

export function ErrorNote({ children }: { children: React.ReactNode }) {
  return children ? <p role="alert" className="rounded-lg bg-[#FFE0EB] px-3 py-2 text-sm text-[#C42B2A]">{children}</p> : null
}

export const fieldLabel = 'mb-1 block text-xs font-semibold text-[#5B76A6]'
