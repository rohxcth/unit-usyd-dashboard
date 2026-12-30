'use client'
import { useState } from 'react'
import { SignOutButton } from '../sign-out-button'
import { ErrorNote } from '@/components/ui/native'
import { send } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { ROLE_LABELS, type UserRole } from '@/types'

const ROLES = Object.entries(ROLE_LABELS) as [UserRole, string][]

export default function OnboardingPage() {
  const [selected, setSelected] = useState<UserRole | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit() {
    if (!selected) return
    setSaving(true)
    const { error } = await send('POST', '/api/auth/request-role', { role: selected })
    if (error) { setError(error); setSaving(false); return }
    window.location.href = '/pending'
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
          <p className="text-sm text-[#718EBF] mb-6">Pick the role you hold. The President will confirm it before you get access.</p>

          <div className="grid grid-cols-1 gap-2 mb-6">
            {ROLES.map(([value, label]) => (
              <button
                key={value}
                onClick={() => setSelected(value)}
                className={`text-left px-4 py-3 rounded-xl border text-sm font-medium transition-all ${
                  selected === value
                    ? 'border-[#0070A2] bg-[#E8F4FB] text-[#0070A2]'
                    : 'border-[#E6EFF5] text-[#343C6A] hover:border-[#0070A2]/30 hover:bg-[#F5F7FA]'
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
            {saving ? 'Sending…' : 'Ask for access'}
          </Button>
          <div className="mt-3"><ErrorNote>{error}</ErrorNote></div>
          <SignOutButton />
        </div>
      </div>
    </div>
  )
}
