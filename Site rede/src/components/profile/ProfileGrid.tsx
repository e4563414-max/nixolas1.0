'use client'

import React, { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Post, Profile } from '@/types/database'
import { PostCard } from '@/components/feed/PostCard'
import { Image as ImageIcon, Repeat, Bookmark, Grid } from 'lucide-react'
import Link from 'next/link'
import NextImage from 'next/image'
import { getStorageUrl } from '@/lib/utils'

interface ProfileGridProps {
  profile: Profile
  currentUserId: string
}

type TabType = 'posts' | 'reposts' | 'saved'

export function ProfileGrid({ profile, currentUserId }: ProfileGridProps) {
  const supabase = createClient()
  
  const [activeTab, setActiveTab] = useState<TabType>('posts')
  const [loading, setLoading] = useState(true)
  
  // Lists
  const [posts, setPosts] = useState<Post[]>([])
  const [reposts, setReposts] = useState<Post[]>([])
  const [savedPosts, setSavedPosts] = useState<Post[]>([])

  const isSelf = profile.id === currentUserId

  const fetchProfileContent = async () => {
    setLoading(true)
    try {
      // 1. Fetch user's posts
      if (activeTab === 'posts') {
        const { data } = await supabase
          .from('posts')
          .select(`
            *,
            profile:profiles(*)
          `)
          .eq('user_id', profile.id)
          .eq('is_deleted', false)
          .order('created_at', { ascending: false })
        
        // Fetch media for each post to display in grid
        const postsWithMedia = await Promise.all(
          (data || []).map(async (post) => {
            const { data: media } = await supabase
              .from('post_media')
              .select('url')
              .eq('post_id', post.id)
              .order('display_order', { ascending: true })
              .limit(1)
            
            return {
              ...post,
              firstMediaUrl: media && media[0] ? media[0].url : null
            }
          })
        )

        setPosts(postsWithMedia as any[])
      }

      // 2. Fetch user's reposts
      if (activeTab === 'reposts') {
        const { data } = await supabase
          .from('reposts')
          .select(`
            post_id,
            post:posts(
              *,
              profile:profiles(*)
            )
          `)
          .eq('user_id', profile.id)
          .order('created_at', { ascending: false })

        const filteredReposts = (data || [])
          .map((r: any) => r.post)
          .filter(p => p && !p.is_deleted) as Post[]

        setReposts(filteredReposts)
      }

      // 3. Fetch user's saved posts (only if isSelf)
      if (activeTab === 'saved' && isSelf) {
        const { data } = await supabase
          .from('saved_posts')
          .select(`
            post_id,
            post:posts(
              *,
              profile:profiles(*)
            )
          `)
          .eq('user_id', currentUserId)
          .order('created_at', { ascending: false })

        const filteredSaved = (data || [])
          .map((s: any) => s.post)
          .filter(p => p && !p.is_deleted) as Post[]
        
        // Load first media for saved posts grid
        const savedWithMedia = await Promise.all(
          filteredSaved.map(async (post) => {
            const { data: media } = await supabase
              .from('post_media')
              .select('url')
              .eq('post_id', post.id)
              .order('display_order', { ascending: true })
              .limit(1)
            
            return {
              ...post,
              firstMediaUrl: media && media[0] ? media[0].url : null
            }
          })
        )

        setSavedPosts(savedWithMedia as any[])
      }
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchProfileContent()
  }, [profile.id, activeTab])

  // Helper render for post grid item
  const renderGridItem = (post: any) => {
    const mediaUrl = post.firstMediaUrl 
      ? getStorageUrl('posts', post.firstMediaUrl) 
      : null

    return (
      <Link
        key={post.id}
        href={`/post/${post.id}`}
        className="relative aspect-square bg-accent rounded-xl overflow-hidden hover:scale-[1.02] active:scale-95 transition-all shadow-sm group"
      >
        {mediaUrl ? (
          <NextImage
            src={mediaUrl}
            alt="Mídia da publicação"
            fill
            className="object-cover group-hover:brightness-75 transition-all"
            sizes="(max-width: 768px) 33vw, 200px"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center p-4 text-xs font-semibold text-muted-foreground text-center">
            {post.caption ? post.caption.slice(0, 50) + '...' : 'Texto'}
          </div>
        )}
        {/* Overlay hover details */}
        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center gap-6 text-white text-sm font-semibold transition-opacity">
          <span>❤️ {post.likes_count}</span>
          <span>💬 {post.comments_count}</span>
        </div>
      </Link>
    )
  }

  return (
    <div className="space-y-6">
      {/* Navigation tabs */}
      <div className="flex border-b border-border">
        <button
          onClick={() => setActiveTab('posts')}
          className={`flex-1 pb-3 text-sm font-semibold border-b-2 flex items-center justify-center gap-1.5 transition-colors ${
            activeTab === 'posts'
              ? 'border-primary text-foreground'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <Grid className="w-4 h-4" />
          <span>Publicações</span>
        </button>

        <button
          onClick={() => setActiveTab('reposts')}
          className={`flex-1 pb-3 text-sm font-semibold border-b-2 flex items-center justify-center gap-1.5 transition-colors ${
            activeTab === 'reposts'
              ? 'border-primary text-foreground'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          <Repeat className="w-4 h-4" />
          <span>Republicações</span>
        </button>

        {isSelf && (
          <button
            onClick={() => setActiveTab('saved')}
            className={`flex-1 pb-3 text-sm font-semibold border-b-2 flex items-center justify-center gap-1.5 transition-colors ${
              activeTab === 'saved'
                ? 'border-primary text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <Bookmark className="w-4 h-4" />
            <span>Guardados</span>
          </button>
        )}
      </div>

      {/* Content tabs */}
      <div>
        {loading ? (
          <div className="grid grid-cols-3 gap-2">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="aspect-square bg-accent rounded-xl animate-pulse" />
            ))}
          </div>
        ) : (
          <>
            {/* Posts Grid */}
            {activeTab === 'posts' && (
              posts.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <p className="font-semibold text-sm">Nenhuma publicação ainda</p>
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  {posts.map(renderGridItem)}
                </div>
              )
            )}

            {/* Reposts List */}
            {activeTab === 'reposts' && (
              reposts.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <p className="font-semibold text-sm">Nenhuma republicação ainda</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {reposts.map((post) => (
                    <PostCard key={post.id} post={post} currentUserId={currentUserId} />
                  ))}
                </div>
              )
            )}

            {/* Saved Grid */}
            {activeTab === 'saved' && isSelf && (
              savedPosts.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <p className="font-semibold text-sm">Nenhuma publicação guardada ainda</p>
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  {savedPosts.map(renderGridItem)}
                </div>
              )
            )}
          </>
        )}
      </div>
    </div>
  )
}
