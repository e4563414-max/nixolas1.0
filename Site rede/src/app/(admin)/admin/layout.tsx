import React from 'react'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { Profile } from '@/types/database'
import Link from 'next/link'
import { Shield, Users, AlertTriangle, FileText, ArrowLeft } from 'lucide-react'

export const dynamic = 'force-dynamic'

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = await createClient()

  // Authenticate user
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    redirect('/login')
  }

  // Double check admin role
  const { data: profile } = await supabase
    .from('profiles')
    .select('role, is_admin')
    .eq('id', user.id)
    .single()

  if (!profile || (!profile.is_admin && profile.role !== 'admin')) {
    redirect('/feed')
  }

  return (
    <div className="min-h-screen flex bg-accent/20">
      {/* Admin Sidebar */}
      <aside className="w-64 bg-card border-r border-border flex flex-col justify-between shrink-0 h-screen sticky top-0">
        <div className="flex-1 flex flex-col pt-5 pb-4 overflow-y-auto">
          {/* Header */}
          <div className="flex items-center px-6 gap-2.5 mb-8">
            <div className="w-8 h-8 rounded-lg bg-red-600 flex items-center justify-center shadow-lg">
              <Shield className="w-4 h-4 text-white" />
            </div>
            <div>
              <span className="font-extrabold text-foreground tracking-tight block">Painel Moderação</span>
              <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">SocialApp Admin</span>
            </div>
          </div>

          {/* Navigation links */}
          <nav className="flex-1 px-4 space-y-1">
            <Link
              href="/admin"
              className="flex items-center gap-3 px-4 py-3 text-sm font-semibold rounded-xl text-foreground hover:bg-accent transition-colors"
            >
              <FileText className="w-5 h-5 text-muted-foreground" />
              <span>Dashboard</span>
            </Link>

            <Link
              href="/admin/users"
              className="flex items-center gap-3 px-4 py-3 text-sm font-semibold rounded-xl text-foreground hover:bg-accent transition-colors"
            >
              <Users className="w-5 h-5 text-muted-foreground" />
              <span>Utilizadores</span>
            </Link>

            <Link
              href="/admin/reports"
              className="flex items-center gap-3 px-4 py-3 text-sm font-semibold rounded-xl text-foreground hover:bg-accent transition-colors"
            >
              <AlertTriangle className="w-5 h-5 text-muted-foreground" />
              <span>Denúncias</span>
            </Link>
          </nav>
        </div>

        {/* Back button */}
        <div className="p-4 border-t border-border">
          <Link
            href="/feed"
            className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl border border-border bg-card text-foreground font-semibold hover:bg-accent active:scale-95 transition-all text-sm"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Voltar ao feed</span>
          </Link>
        </div>
      </aside>

      {/* Admin Content Area */}
      <main className="flex-1 p-8 overflow-y-auto max-h-screen">
        {children}
      </main>
    </div>
  )
}
