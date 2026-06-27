import React, { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { StoriesBar } from '@/components/stories/StoriesBar'
import { FeedList } from '@/components/feed/FeedList'
import { Profile } from '@/types/database'
import { PostSkeleton } from '@/components/feed/PostSkeleton'
import { Loader2 } from 'lucide-react'

export const dynamic = 'force-dynamic'

export default async function FeedPage() {
  const supabase = await createClient()

  // 1. Get user session
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    redirect('/login')
  }

  // 2. Get profile
  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single()

  if (!profile) {
    redirect('/login')
  }

  const typedProfile = profile as Profile

  return (
    <div className="max-w-2xl mx-auto px-4 py-6 space-y-6">
      {/* Stories Bar */}
      <Suspense fallback={
        <div className="flex items-center gap-4 py-4 px-4 bg-card border border-border rounded-2xl overflow-x-auto">
          <Loader2 className="w-5 h-5 animate-spin text-primary" />
        </div>
      }>
        <StoriesBar profile={typedProfile} />
      </Suspense>

      {/* Main Feed List */}
      <div className="space-y-6">
        <Suspense fallback={
          <div className="space-y-4">
            <PostSkeleton />
            <PostSkeleton />
          </div>
        }>
          <FeedList currentUserId={typedProfile.id} />
        </Suspense>
      </div>
    </div>
  )
}
