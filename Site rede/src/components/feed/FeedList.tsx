'use client'

import React, { useState, useEffect, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Post } from '@/types/database'
import { PostCard } from '@/components/feed/PostCard'
import { PostSkeleton } from '@/components/feed/PostSkeleton'
import { Loader2 } from 'lucide-react'

interface FeedListProps {
  currentUserId: string
}

export function FeedList({ currentUserId }: FeedListProps) {
  const supabase = createClient()

  const [posts, setPosts] = useState<Post[]>([])
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [hasMore, setHasMore] = useState(true)
  const [offset, setOffset] = useState(0)
  
  const sentinelRef = useRef<HTMLDivElement>(null)
  const PAGE_SIZE = 6

  // Fetch posts
  const fetchPosts = async (offsetIndex: number, isInitial = false) => {
    if (isInitial) {
      setLoading(true)
    } else {
      setLoadingMore(true)
    }

    try {
      // Fetch followed users first to apply feed visibility filters
      const { data: followings } = await supabase
        .from('followers')
        .select('following_id')
        .eq('follower_id', currentUserId)
      
      const followingIds = (followings || []).map(f => f.following_id)
      
      // Select posts
      let query = supabase
        .from('posts')
        .select(`
          *,
          profile:profiles(*)
        `)
        .eq('is_deleted', false)
        .order('created_at', { ascending: false })
        .range(offsetIndex, offsetIndex + PAGE_SIZE - 1)

      const { data, error } = await query

      if (error) throw error

      const rawPosts = (data || []) as any[]

      // Filter feed items client-side/database-side:
      // Post must be public OR (from followed account) OR (authored by user) OR (user is admin)
      const { data: userProfile } = await supabase
        .from('profiles')
        .select('role, is_admin')
        .eq('id', currentUserId)
        .single()
      
      const isAdmin = userProfile?.is_admin || userProfile?.role === 'admin'

      const visiblePosts = rawPosts.filter(post => {
        const isAuthor = post.user_id === currentUserId
        const isProfilePublic = !post.profile.is_private
        const isUserFollowing = followingIds.includes(post.user_id)
        
        return isAuthor || isProfilePublic || isUserFollowing || isAdmin
      })

      if (isInitial) {
        setPosts(visiblePosts)
      } else {
        setPosts(prev => [...prev, ...visiblePosts])
      }

      // If less than requested returned, we reached end of page
      if (rawPosts.length < PAGE_SIZE) {
        setHasMore(false)
      } else {
        setHasMore(true)
      }
    } catch (err) {
      console.error('Erro ao buscar posts:', err)
    } finally {
      setLoading(false)
      setLoadingMore(false)
    }
  }

  // Initial load
  useEffect(() => {
    fetchPosts(0, true)
  }, [currentUserId])

  // Infinite Scroll IntersectionObserver
  useEffect(() => {
    if (loading || !hasMore) return

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && !loadingMore) {
          const nextOffset = offset + PAGE_SIZE
          setOffset(nextOffset)
          fetchPosts(nextOffset)
        }
      },
      { threshold: 1.0 }
    )

    const currentSentinel = sentinelRef.current
    if (currentSentinel) {
      observer.observe(currentSentinel)
    }

    return () => {
      if (currentSentinel) {
        observer.unobserve(currentSentinel)
      }
    }
  }, [offset, hasMore, loading, loadingMore])

  const handleDeletePost = (postId: string) => {
    setPosts(prev => prev.filter(p => p.id !== postId))
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <PostSkeleton />
        <PostSkeleton />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {posts.length === 0 ? (
        <div className="text-center py-12 bg-card border border-border rounded-2xl p-6">
          <p className="font-semibold text-foreground mb-1">Nada para ver aqui...</p>
          <p className="text-sm text-muted-foreground">
            Segue outras pessoas ou publica momentos para veres publicações no teu feed!
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {posts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              currentUserId={currentUserId}
              onDelete={handleDeletePost}
            />
          ))}
        </div>
      )}

      {/* Infinite Scroll Sentinel */}
      {hasMore && (
        <div ref={sentinelRef} className="flex justify-center py-4">
          {loadingMore && <Loader2 className="w-6 h-6 animate-spin text-primary" />}
        </div>
      )}
    </div>
  )
}
