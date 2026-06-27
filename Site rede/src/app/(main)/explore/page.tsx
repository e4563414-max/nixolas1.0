import React, { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import SearchClient from './SearchClient'
import { Loader2 } from 'lucide-react'

export const dynamic = 'force-dynamic'

export default async function ExplorePage() {
  const supabase = await createClient()

  // Authenticate user
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    redirect('/login')
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-6">
      <Suspense fallback={
        <div className="flex justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      }>
        <SearchClient currentUserId={user.id} />
      </Suspense>
    </div>
  )
}
