'use client'
import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { ROLE_LABELS, ROLE_PORTFOLIO_MAP, type UserRole } from '@/types'

const ROLES = Object.entries(ROLE_LABELS) as [UserRole, string][]

export default function OnboardingPage() {
  const supabase = createClient()
  const router = useRouter()
  const [selected, setSelected] = useState<UserRole | null>(null)
  const [saving, setSaving] = useState(false)

  async function handleSubmit() {
    if (!selected) return
    setSaving(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { router.push('/login'); return }

    const portfolio = ROLE_PORTFOLIO_MAP[selected] ?? null
    await supabase.from('profiles').update({ role: selected, portfolio }).eq('id', user.id)
    router.push('/')
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f8fafc] p-4">
      <div className="w-full max-w-md">
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-8">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#004D6F] to-[#0073A6] shadow-sm">
              <span className="text-white font-black text-sm">U</span>
            </div>
            <div>
              <div className="text-sm font-bold text-[#0d1f2a]">UNIT USYD</div>
              <div className="text-xs text-[#4f6b7b]">Exec Portal</div>
            </div>
          </div>

          <h1 className="text-xl font-bold text-[#0d1f2a] mb-1">Welcome! What&apos;s your role?</h1>
          <p className="text-sm text-[#4f6b7b] mb-6">Select your role so we can set up your access correctly.</p>

          <div className="grid grid-cols-1 gap-2 mb-6">
            {ROLES.map(([value, label]) => (
              <button
                key={value}
                onClick={() => setSelected(value)}
                className={`text-left px-4 py-3 rounded-xl border text-sm font-medium transition-all ${
                  selected === value
                    ? 'border-[#004D6F] bg-[#004D6F]/5 text-[#004D6F]'
                    : 'border-slate-100 text-[#0d1f2a] hover:border-slate-200 hover:bg-slate-50'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <Button
            className="w-full"
            disabled={!selected || saving}
            onClick={handleSubmit}
          >
            {saving ? 'Setting up...' : 'Continue to portal →'}
          </Button>
        </div>
      </div>
    </div>
  )
}
