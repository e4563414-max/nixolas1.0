'use client'

import React, { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Profile } from '@/types/database'
import { Modal } from '@/components/ui/Modal'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { Loader2 } from 'lucide-react'
import Link from 'next/link'

interface FollowersModalProps {
  isOpen: boolean
  onClose: () => void
  userId: string
  username: string
  initialTab?: 'followers' | 'following'
}

export function FollowersModal({
  isOpen,
  onClose,
  userId,
  username,
  initialTab = 'followers',
}: FollowersModalProps) {
  const supabase = createClient()
  const [activeTab, setActiveTab] = useState<'followers' | 'following'>(initialTab)
  const [loading, setLoading] = useState(true)
  const [list, setList] = useState<Profile[]>([])
  const [myFollowingIds, setMyFollowingIds] = useState<string[]>([])
  
  // Current user auth check
  const [currentUserId, setCurrentUserId] = useState<string | null>(null)

  useEffect(() => {
    const checkAuth = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        setCurrentUserId(user.id)
        
        // Fetch current user's following list to show follow/unfollow states
        const { data: followings } = await supabase
          .from('followers')
          .select('following_id')
          .eq('follower_id', user.id)
        setMyFollowingIds((followings || []).map(f => f.following_id))
      }
    }
    checkAuth()
  }, [supabase])

  const fetchList = async () => {
    setLoading(true)
    try {
      if (activeTab === 'followers') {
        // Fetch users following this profile
        const { data, error } = await supabase
          .from('followers')
          .select(`
            follower:profiles!followers_follower_id_fkey(*)
          `)
          .eq('following_id', userId)

        if (error) throw error
        setList((data || []).map((d: any) => d.follower).filter(Boolean))
      } else {
        // Fetch users followed by this profile
        const { data, error } = await supabase
          .from('followers')
          .select(`
            following:profiles!followers_following_id_fkey(*)
          `)
          .eq('follower_id', userId)

        if (error) throw error
        setList((data || []).map((d: any) => d.following).filter(Boolean))
      }
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (isOpen) {
      fetchList()
    }
  }, [isOpen, activeTab, userId])

  const handleFollowToggle = async (targetUser: Profile) => {
    if (!currentUserId) return
    const isFollowing = myFollowingIds.includes(targetUser.id)

    try {
      if (isFollowing) {
        // Unfollow
        await supabase
          .from('followers')
          .delete()
          .eq('follower_id', currentUserId)
          .eq('following_id', targetUser.id)
        
        setMyFollowingIds(prev => prev.filter(id => id !== targetUser.id))
      } else {
        // Follow
        if (targetUser.is_private) {
          await supabase
            .from('follow_requests')
            .insert({
              requester_id: currentUserId,
              target_id: targetUser.id,
              status: 'pending'
            })
          alert('Pedido de seguimento enviado!')
        } else {
          await supabase
            .from('followers')
            .insert({
              follower_id: currentUserId,
              following_id: targetUser.id
            })
          
          setMyFollowingIds(prev => [...prev, targetUser.id])
        }
      }
    } catch (err) {
      console.error(err)
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`@${username}`}>
      <div className="flex flex-col gap-4">
        {/* Tabs */}
        <div className="flex border-b border-border pb-2 shrink-0">
          <button
            onClick={() => setActiveTab('followers')}
            className={`flex-1 pb-2 text-sm font-semibold border-b-2 transition-colors ${
              activeTab === 'followers'
                ? 'border-primary text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            Seguidores
          </button>
          <button
            onClick={() => setActiveTab('following')}
            className={`flex-1 pb-2 text-sm font-semibold border-b-2 transition-colors ${
              activeTab === 'following'
                ? 'border-primary text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            A seguir
          </button>
        </div>

        {/* List */}
        <div className="max-h-[350px] overflow-y-auto pr-1">
          {loading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-primary" />
            </div>
          ) : list.length === 0 ? (
            <p className="text-center text-sm text-muted-foreground py-8">
              Nenhum utilizador encontrado.
            </p>
          ) : (
            <div className="space-y-4">
              {list.map((user) => {
                const isSelf = currentUserId === user.id
                const isFollowing = myFollowingIds.includes(user.id)

                return (
                  <div key={user.id} className="flex items-center justify-between">
                    <Link
                      href={`/profile/${user.username}`}
                      onClick={onClose}
                      className="flex items-center gap-3 hover:opacity-90 min-w-0 flex-1 mr-4"
                    >
                      <Avatar src={user.avatar_url} alt={user.display_name} size="sm" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1">
                          <span className="font-bold text-sm text-foreground truncate">
                            {user.display_name}
                          </span>
                          {user.is_verified && <span className="badge-verified">✓</span>}
                        </div>
                        <p className="text-xs text-muted-foreground truncate">@{user.username}</p>
                      </div>
                    </Link>

                    {!isSelf && currentUserId && (
                      <Button
                        variant={isFollowing ? 'outline' : 'primary'}
                        size="sm"
                        onClick={() => handleFollowToggle(user)}
                        className="py-1.5 px-4 rounded-lg text-xs"
                      >
                        {isFollowing ? 'A seguir' : 'Seguir'}
                      </Button>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </Modal>
  )
}
