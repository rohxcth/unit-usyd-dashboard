'use client'
import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { ROLE_LABELS, ROLE_PORTFOLIO_MAP, CORE_ROLES, type UserRole } from '@/types'

// Core/exec roles are assigned by the president only — not selectable on signup
const ROLES = (Object.entries(ROLE_LABELS) as [UserRole, string][]).filter(
  ([role]) => !CORE_ROLES.includes(role)
)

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
    <div className="min-h-screen flex items-center justify-center bg-[#F5F7FA] p-4">
      <div className="w-full max-w-md">
        <div className="bg-white rounded-3xl border border-[#E6EFF5] shadow-sm p-8">
          <div className="mb-6">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/unit-logo-black.png" alt="UNIT USYD" className="w-36 object-contain" />
          </div>

          <h1 className="text-xl font-bold text-[#343C6A] mb-1">Welcome! What&apos;s your role?</h1>
          <p className="text-sm text-[#718EBF] mb-6">Select your role so we can set up your access correctly.</p>

          <div className="grid grid-cols-1 gap-2 mb-6">
            {ROLES.map(([value, label]) => (
              <button
                key={value}
                onClick={() => setSelected(value)}
                className={`text-left px-4 py-3 rounded-xl border text-sm font-medium transition-all ${
                  selected === value
                    ? 'border-[#1814F3] bg-[#E8EDFF] text-[#1814F3]'
                    : 'border-[#E6EFF5] text-[#343C6A] hover:border-[#1814F3]/30 hover:bg-[#F5F7FA]'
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
