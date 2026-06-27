import React, { Suspense } from 'react'
import { redirect, notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { ProfileHeader } from '@/components/profile/ProfileHeader'
import { ProfileGrid } from '@/components/profile/ProfileGrid'
import { Lock, EyeOff, Loader2 } from 'lucide-react'
import { Profile } from '@/types/database'

interface ProfilePageProps {
  params: Promise<{ username: string }>
}

export const dynamic = 'force-dynamic'

export default async function ProfilePage({ params }: ProfilePageProps) {
  const { username } = await params
  const supabase = await createClient()

  // 1. Authenticate user
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    redirect('/login')
  }

  // 2. Fetch profile by username (case-insensitive)
  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .ilike('username', username)
    .maybeSingle()

  if (!profile) {
    notFound()
  }

  const typedProfile = profile as Profile
  const isSelf = typedProfile.id === user.id

  // 3. Check follow status (if account is private and not self)
  let isFollowing = false
  if (!isSelf) {
    const { data: follow } = await supabase
      .from('followers')
      .select('id')
      .eq('follower_id', user.id)
      .eq('following_id', typedProfile.id)
      .maybeSingle()
    isFollowing = !!follow
  }

  // 4. Verify admin status
  const { data: currentUserProfile } = await supabase
    .from('profiles')
    .select('is_admin, role')
    .eq('id', user.id)
    .single()
  
  const isAdmin = currentUserProfile?.is_admin || currentUserProfile?.role === 'admin'

  // Is content visible
  const isContentVisible = isSelf || !typedProfile.is_private || isFollowing || isAdmin

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 space-y-6">
      {/* Profile Header */}
      <Suspense fallback={
        <div className="h-64 bg-accent animate-pulse rounded-2xl" />
      }>
        <ProfileHeader
          profile={typedProfile}
          currentUserId={user.id}
        />
      </Suspense>

      {/* Profile Feed Content */}
      {isContentVisible ? (
        <Suspense fallback={
          <div className="flex justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        }>
          <ProfileGrid
            profile={typedProfile}
            currentUserId={user.id}
          />
        </Suspense>
      ) : (
        <div className="bg-card border border-border rounded-2xl p-12 text-center space-y-3">
          <div className="w-12 h-12 bg-accent rounded-full flex items-center justify-center mx-auto text-muted-foreground">
            <Lock className="w-6 h-6" />
          </div>
          <h3 className="font-bold text-lg text-foreground">Esta conta é privada</h3>
          <p className="text-sm text-muted-foreground max-w-sm mx-auto">
            Segue esta conta para veres as suas publicações, stories, fotos e vídeos.
          </p>
        </div>
      )}
    </div>
  )
}
