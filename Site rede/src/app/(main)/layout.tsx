import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { Profile } from '@/types/database'
import Sidebar from '@/components/layout/Sidebar'
import TopBar from '@/components/layout/TopBar'
import BottomNav from '@/components/layout/BottomNav'
import { ShieldBan } from 'lucide-react'

export default async function MainLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = await createClient()

  // ── Auth check ──────────────────────────────────────────────────────────────
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    redirect('/login')
  }

  // ── Fetch profile ────────────────────────────────────────────────────────────
  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single()

  if (profileError || !profile) {
    redirect('/login')
  }

  // ── Ban check ────────────────────────────────────────────────────────────────
  const { data: activeBan } = await supabase
    .from('bans')
    .select('*')
    .eq('user_id', user.id)
    .or('expires_at.is.null,expires_at.gt.now()')
    .limit(1)
    .maybeSingle()

  if (activeBan) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-4">
        <div className="max-w-md w-full text-center space-y-6 p-8 rounded-2xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30">
          <div className="flex justify-center">
            <div className="w-20 h-20 rounded-full bg-red-100 dark:bg-red-900/40 flex items-center justify-center">
              <ShieldBan className="w-10 h-10 text-red-500" />
            </div>
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-bold text-red-600 dark:text-red-400">
              Conta Suspensa
            </h1>
            <p className="text-muted-foreground text-sm leading-relaxed">
              A sua conta foi suspensa por violação dos nossos termos de serviço.
            </p>
          </div>
          {activeBan.reason && (
            <div className="p-4 rounded-xl bg-red-100 dark:bg-red-900/30 text-left">
              <p className="text-xs font-semibold text-red-700 dark:text-red-300 uppercase tracking-wider mb-1">
                Motivo
              </p>
              <p className="text-sm text-red-600 dark:text-red-400">{activeBan.reason}</p>
            </div>
          )}
          {activeBan.expires_at && (
            <div className="p-4 rounded-xl bg-red-100 dark:bg-red-900/30 text-left">
              <p className="text-xs font-semibold text-red-700 dark:text-red-300 uppercase tracking-wider mb-1">
                Suspensão até
              </p>
              <p className="text-sm text-red-600 dark:text-red-400">
                {new Date(activeBan.expires_at).toLocaleDateString('pt-PT', {
                  day: '2-digit',
                  month: 'long',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </p>
            </div>
          )}
          <p className="text-xs text-muted-foreground">
            Se acredita que isto é um erro, contacte o suporte.
          </p>
        </div>
      </div>
    )
  }

  const typedProfile = profile as Profile

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop sidebar – hidden below lg */}
      <Sidebar profile={typedProfile} />

      {/* Main column */}
      <div className="flex-1 flex flex-col lg:ml-[240px]">
        <TopBar profile={typedProfile} />
        <main className="flex-1 pb-16 lg:pb-0">{children}</main>
      </div>

      {/* Mobile bottom navigation – hidden above lg */}
      <BottomNav profile={typedProfile} />
    </div>
  )
}
