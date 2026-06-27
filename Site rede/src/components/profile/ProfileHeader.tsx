'use client'

import React, { useState, useEffect } from 'react'
import { Profile } from '@/types/database'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { createClient } from '@/lib/supabase/client'
import { MapPin, Calendar, Settings, ShieldAlert, AlertTriangle } from 'lucide-react'
import { EditProfileModal } from '@/components/profile/EditProfileModal'
import { FollowersModal } from '@/components/profile/FollowersModal'
import { ReportModal } from '@/components/feed/ReportModal'
import { getStorageUrl } from '@/lib/utils'
import Image from 'next/image'

interface ProfileHeaderProps {
  profile: Profile
  currentUserId: string
  onUpdate?: () => void
}

export function ProfileHeader({ profile, currentUserId, onUpdate }: ProfileHeaderProps) {
  const supabase = createClient()
  
  // Modals
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [isFollowersOpen, setIsFollowersOpen] = useState(false)
  const [followersTab, setFollowersTab] = useState<'followers' | 'following'>('followers')
  
  const [showReportModal, setShowReportModal] = useState(false)

  // Followers / Following states
  const [isFollowing, setIsFollowing] = useState(false)
  const [isRequestPending, setIsRequestPending] = useState(false)
  
  const [followersCount, setFollowersCount] = useState(profile.followers_count)
  const [followingCount, setFollowingCount] = useState(profile.following_count)

  const isSelf = profile.id === currentUserId

  // Fetch follow states on mount / profile change
  useEffect(() => {
    const checkFollowState = async () => {
      if (isSelf) return

      // Check following
      const { data: followData } = await supabase
        .from('followers')
        .select('id')
        .eq('follower_id', currentUserId)
        .eq('following_id', profile.id)
        .maybeSingle()

      setIsFollowing(!!followData)

      // Check request pending
      const { data: requestData } = await supabase
        .from('follow_requests')
        .select('id')
        .eq('requester_id', currentUserId)
        .eq('target_id', profile.id)
        .eq('status', 'pending')
        .maybeSingle()
      
      setIsRequestPending(!!requestData)
    }

    checkFollowState()
    setFollowersCount(profile.followers_count)
    setFollowingCount(profile.following_count)
  }, [profile.id, currentUserId, isSelf, supabase])

  const handleFollowToggle = async () => {
    try {
      if (isFollowing) {
        // Unfollow
        await supabase
          .from('followers')
          .delete()
          .eq('follower_id', currentUserId)
          .eq('following_id', profile.id)
        
        setIsFollowing(false)
        setFollowersCount(prev => Math.max(0, prev - 1))
      } else if (isRequestPending) {
        // Cancel request
        await supabase
          .from('follow_requests')
          .delete()
          .eq('requester_id', currentUserId)
          .eq('target_id', profile.id)
        
        setIsRequestPending(false)
      } else {
        // Follow / Request
        if (profile.is_private) {
          await supabase
            .from('follow_requests')
            .insert({
              requester_id: currentUserId,
              target_id: profile.id,
              status: 'pending'
            })
          setIsRequestPending(true)
        } else {
          await supabase
            .from('followers')
            .insert({
              follower_id: currentUserId,
              following_id: profile.id
            })
          setIsFollowing(true)
          setFollowersCount(prev => prev + 1)
        }
      }
      if (onUpdate) onUpdate()
    } catch (err) {
      console.error(err)
    }
  }

  const openFollowersModal = (tab: 'followers' | 'following') => {
    setFollowersTab(tab)
    setIsFollowersOpen(true)
  }

  // Cover & Avatar full URLs
  const coverUrl = profile.cover_url ? getStorageUrl('covers', profile.cover_url) : null

  return (
    <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm">
      {/* Cover Photo */}
      <div className="h-44 md:h-56 bg-accent relative border-b border-border">
        {coverUrl ? (
          <Image
            src={coverUrl}
            alt="Capa do perfil"
            fill
            priority
            className="object-cover"
            sizes="(max-width: 768px) 100vw, 800px"
          />
        ) : (
          <div className="w-full h-full bg-brand-gradient opacity-85" />
        )}
      </div>

      {/* Profile Details Container */}
      <div className="px-6 pb-6 relative">
        
        {/* Overlapping Avatar */}
        <div className="absolute -top-12 md:-top-16 left-6 border-4 border-card rounded-full shadow-md z-10 shrink-0">
          <Avatar
            src={profile.avatar_url}
            alt={profile.display_name}
            size="2xl"
            isOnline={profile.is_online}
          />
        </div>

        {/* Action Buttons Row */}
        <div className="flex items-center justify-end h-16 gap-3 pt-3">
          {isSelf ? (
            <Button
              variant="outline"
              size="sm"
              icon={<Settings className="w-4 h-4" />}
              onClick={() => setIsEditOpen(true)}
              className="py-2.5 px-4 rounded-xl text-xs font-bold"
            >
              Editar perfil
            </Button>
          ) : (
            <>
              <Button
                variant={isFollowing ? 'outline' : 'primary'}
                size="sm"
                onClick={handleFollowToggle}
                className="py-2.5 px-6 rounded-xl text-xs font-bold"
              >
                {isFollowing ? 'A seguir' : isRequestPending ? 'Pedido enviado' : 'Seguir'}
              </Button>

              <Button
                variant="outline"
                size="sm"
                icon={<AlertTriangle className="w-4 h-4 text-red-500" />}
                onClick={() => setShowReportModal(true)}
                className="p-2.5 rounded-xl border border-border"
                title="Denunciar perfil"
              />
            </>
          )}
        </div>

        {/* User Info details */}
        <div className="mt-4 space-y-3">
          <div>
            <div className="flex items-center gap-1.5">
              <h2 className="text-xl font-bold text-foreground">{profile.display_name}</h2>
              {profile.is_verified && <span className="badge-verified" title="Verificado">✓</span>}
            </div>
            <p className="text-sm text-muted-foreground">@{profile.username}</p>
          </div>

          {/* Bio */}
          {profile.bio && (
            <p className="text-sm text-foreground leading-relaxed break-words whitespace-pre-wrap max-w-xl">
              {profile.bio}
            </p>
          )}

          {/* Stats count row */}
          <div className="flex items-center gap-6 py-2 border-y border-border/40 text-sm">
            <div className="flex items-center gap-1.5">
              <span className="font-extrabold text-foreground">{profile.posts_count}</span>
              <span className="text-muted-foreground text-xs font-medium uppercase tracking-wider">Publicações</span>
            </div>

            <button
              onClick={() => openFollowersModal('followers')}
              className="flex items-center gap-1.5 hover:underline"
            >
              <span className="font-extrabold text-foreground">{followersCount}</span>
              <span className="text-muted-foreground text-xs font-medium uppercase tracking-wider">Seguidores</span>
            </button>

            <button
              onClick={() => openFollowersModal('following')}
              className="flex items-center gap-1.5 hover:underline"
            >
              <span className="font-extrabold text-foreground">{followingCount}</span>
              <span className="text-muted-foreground text-xs font-medium uppercase tracking-wider">A seguir</span>
            </button>
          </div>

          {/* Dates & locations */}
          <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground pt-1">
            <span className="flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" />
              <span>
                Conta criada em{' '}
                {new Date(profile.created_at).toLocaleDateString('pt-PT', {
                  month: 'long',
                  year: 'numeric',
                })}
              </span>
            </span>
          </div>
        </div>
      </div>

      {/* Edit Profile Modal */}
      {isEditOpen && (
        <EditProfileModal
          isOpen={isEditOpen}
          onClose={() => setIsEditOpen(false)}
          profile={profile}
          onSuccess={() => {
            setIsEditOpen(false)
            if (onUpdate) onUpdate()
          }}
        />
      )}

      {/* Followers Modal */}
      {isFollowersOpen && (
        <FollowersModal
          isOpen={isFollowersOpen}
          onClose={() => setIsFollowersOpen(false)}
          userId={profile.id}
          username={profile.username}
          initialTab={followersTab}
        />
      )}

      {/* Report Modal */}
      {showReportModal && (
        <ReportModal
          isOpen={showReportModal}
          onClose={() => setShowReportModal(false)}
          reportedUserId={profile.id}
          reporterId={currentUserId}
        />
      )}
    </div>
  )
}
