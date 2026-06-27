import React, { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { NotificationList } from '@/components/notifications/NotificationList'
import { Loader2, Bell } from 'lucide-react'

export const dynamic = 'force-dynamic'

export default async function NotificationsPage() {
  const supabase = await createClient()

  // Authenticate user
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    redirect('/login')
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-6 space-y-6">
      {/* Page Header */}
      <div className="bg-card border border-border rounded-2xl p-6 flex items-center gap-4 shadow-sm">
        <div className="w-12 h-12 bg-primary/10 text-primary rounded-xl flex items-center justify-center">
          <Bell className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-foreground">Notificações</h1>
          <p className="text-sm text-muted-foreground">
            Acompanha as atividades da tua conta.
          </p>
        </div>
      </div>

      {/* Notifications List container */}
      <Suspense fallback={
        <div className="flex justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      }>
        <NotificationList currentUserId={user.id} />
      </Suspense>
    </div>
  )
}
