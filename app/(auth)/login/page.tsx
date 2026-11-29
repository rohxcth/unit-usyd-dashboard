import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { LoginButton } from './login-button'

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (user) redirect('/')

  const { error } = await searchParams

  return (
    <div className="min-h-screen flex">
      {/* Left panel — branding */}
      <div className="hidden lg:flex lg:w-1/2 flex-col justify-between p-12 bg-gradient-to-br from-[#004D6F] via-[#0073A6] to-[#49BDE2] relative overflow-hidden">
        {/* Background decoration */}
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-20 left-20 w-64 h-64 rounded-full bg-white" />
          <div className="absolute bottom-10 right-10 w-96 h-96 rounded-full bg-white" />
          <div className="absolute top-1/2 left-1/3 w-48 h-48 rounded-full bg-white" />
        </div>

        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20 backdrop-blur-sm">
              <span className="text-white font-black text-sm">U</span>
            </div>
            <span className="text-white font-bold text-lg">UNIT USYD</span>
          </div>
        </div>

        <div className="relative z-10">
          <h1 className="text-4xl font-bold text-white leading-tight mb-4">
            Your exec team,<br />
            all in one place.
          </h1>
          <p className="text-blue-100 text-lg leading-relaxed">
            Manage tasks, track events, coordinate meetings, and keep the whole team aligned — from day one to handover.
          </p>
        </div>

        <div className="relative z-10 flex flex-col gap-3">
          {[
            { label: 'Task management', desc: 'Assign and track tasks across portfolios' },
            { label: 'Event tracker', desc: 'Never miss a pre or post event task again' },
            { label: 'Team calendar', desc: 'Stay on top of key dates and deadlines' },
          ].map((f) => (
            <div key={f.label} className="flex items-center gap-3">
              <div className="h-1.5 w-1.5 rounded-full bg-[#49BDE2] flex-shrink-0" />
              <div>
                <span className="text-white font-semibold text-sm">{f.label}</span>
                <span className="text-blue-200 text-sm ml-2">— {f.desc}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Right panel — sign in */}
      <div className="flex flex-1 flex-col items-center justify-center p-8 bg-white">
        <div className="w-full max-w-sm">
          {/* Mobile logo */}
          <div className="lg:hidden flex items-center gap-3 mb-10 justify-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#004D6F] to-[#0073A6] shadow-sm">
              <span className="text-white font-black text-sm">U</span>
            </div>
            <span className="font-bold text-xl text-[#0d1f2a]">UNIT USYD</span>
          </div>

          <div className="mb-8">
            <h2 className="text-2xl font-bold text-[#0d1f2a] mb-2">Sign in to the portal</h2>
            <p className="text-[#4f6b7b] text-sm leading-relaxed">
              Use your Google account to sign in. If you're new, your request will be reviewed by the core team.
            </p>
          </div>

          {error && (
            <div className="mb-6 rounded-xl bg-red-50 border border-red-100 px-4 py-3 text-sm text-red-600">
              {error === 'auth_callback_failed' ? 'Sign-in failed. Please try again.' : error}
            </div>
          )}

          <LoginButton />

          <p className="mt-6 text-center text-xs text-slate-400">
            By signing in, you agree to UNIT USYD&apos;s internal portal terms.
          </p>
        </div>
      </div>
    </div>
  )
}
