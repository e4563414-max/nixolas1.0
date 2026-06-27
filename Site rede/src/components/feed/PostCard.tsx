'use client'

import React, { useState, useEffect } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Post, Profile } from '@/types/database'
import { Avatar } from '@/components/ui/Avatar'
import { CommentSection } from '@/components/feed/CommentSection'
import { ReportModal } from '@/components/feed/ReportModal'
import { getStorageUrl, formatDate } from '@/lib/utils'
import { 
  Heart, 
  MessageCircle, 
  Repeat, 
  Bookmark, 
  Share2, 
  MoreHorizontal, 
  MapPin, 
  Trash2, 
  AlertTriangle,
  Play,
  Volume2,
  VolumeX
} from 'lucide-react'

interface PostCardProps {
  post: Post
  currentUserId: string
  onDelete?: (postId: string) => void
}

export function PostCard({ post, currentUserId, onDelete }: PostCardProps) {
  const supabase = createClient()

  // States
  const [likesCount, setLikesCount] = useState(post.likes_count)
  const [isLiked, setIsLiked] = useState(false)
  const [isSaved, setIsSaved] = useState(false)
  const [isReposted, setIsReposted] = useState(false)
  const [commentsCount, setCommentsCount] = useState(post.comments_count)
  
  const [showComments, setShowComments] = useState(false)
  const [showOptionsMenu, setShowOptionsMenu] = useState(false)
  const [showReportModal, setShowReportModal] = useState(false)
  const [isFollowing, setIsFollowing] = useState(false)

  // Media states
  const [mediaList, setMediaList] = useState<any[]>([])
  const [currentMediaIndex, setCurrentMediaIndex] = useState(0)
  const [videoMuted, setVideoMuted] = useState(true)

  const isOwnPost = post.user_id === currentUserId

  // Fetch media & interactions on mount
  useEffect(() => {
    const fetchPostDetails = async () => {
      // Fetch media files
      const { data: mediaData } = await supabase
        .from('post_media')
        .select('*')
        .eq('post_id', post.id)
        .order('display_order', { ascending: true })
      
      setMediaList(mediaData || [])

      // Check if liked
      const { data: likedData } = await supabase
        .from('likes')
        .select('id')
        .eq('user_id', currentUserId)
        .eq('post_id', post.id)
        .maybeSingle()
      setIsLiked(!!likedData)

      // Check if saved
      const { data: savedData } = await supabase
        .from('saved_posts')
        .select('id')
        .eq('user_id', currentUserId)
        .eq('post_id', post.id)
        .maybeSingle()
      setIsSaved(!!savedData)

      // Check if reposted
      const { data: repostedData } = await supabase
        .from('reposts')
        .select('id')
        .eq('user_id', currentUserId)
        .eq('post_id', post.id)
        .maybeSingle()
      setIsReposted(!!repostedData)

      // Check if following
      if (!isOwnPost) {
        const { data: followData } = await supabase
          .from('followers')
          .select('id')
          .eq('follower_id', currentUserId)
          .eq('following_id', post.user_id)
          .maybeSingle()
        setIsFollowing(!!followData)
      }
    }

    fetchPostDetails()
  }, [post.id, currentUserId, supabase, isOwnPost])

  // Handle Like
  const handleLike = async () => {
    const nextLiked = !isLiked
    setIsLiked(nextLiked)
    setLikesCount(prev => Math.max(0, prev + (nextLiked ? 1 : -1)))

    try {
      if (nextLiked) {
        await supabase.from('likes').insert({ user_id: currentUserId, post_id: post.id })
      } else {
        await supabase.from('likes').delete().eq('user_id', currentUserId).eq('post_id', post.id)
      }
    } catch {
      // Rollback
      setIsLiked(!nextLiked)
      setLikesCount(prev => prev + (nextLiked ? -1 : 1))
    }
  }

  // Handle Save
  const handleSave = async () => {
    const nextSaved = !isSaved
    setIsSaved(nextSaved)

    try {
      if (nextSaved) {
        await supabase.from('saved_posts').insert({ user_id: currentUserId, post_id: post.id })
      } else {
        await supabase.from('saved_posts').delete().eq('user_id', currentUserId).eq('post_id', post.id)
      }
    } catch {
      setIsSaved(!nextSaved)
    }
  }

  // Handle Repost
  const handleRepost = async () => {
    const nextRepost = !isReposted
    setIsReposted(nextRepost)

    try {
      if (nextRepost) {
        await supabase.from('reposts').insert({ user_id: currentUserId, post_id: post.id })
      } else {
        await supabase.from('reposts').delete().eq('user_id', currentUserId).eq('post_id', post.id)
      }
    } catch {
      setIsReposted(!nextRepost)
    }
  }

  // Handle Follow
  const handleFollow = async () => {
    try {
      if (isFollowing) {
        await supabase
          .from('followers')
          .delete()
          .eq('follower_id', currentUserId)
          .eq('following_id', post.user_id)
        setIsFollowing(false)
      } else {
        // If private, send request
        if (post.profile.is_private) {
          await supabase
            .from('follow_requests')
            .insert({ requester_id: currentUserId, target_id: post.user_id, status: 'pending' })
          alert('Pedido de seguimento enviado!')
        } else {
          await supabase
            .from('followers')
            .insert({ follower_id: currentUserId, following_id: post.user_id })
          setIsFollowing(true)
        }
      }
    } catch (err) {
      console.error(err)
    }
  }

  // Copy post link
  const handleCopyLink = () => {
    const url = `${window.location.origin}/post/${post.id}`
    navigator.clipboard.writeText(url)
    alert('Link copiado para a área de transferência!')
    setShowOptionsMenu(false)
  }

  // Delete post
  const handleDelete = async () => {
    if (!confirm('Tens a certeza que desejas eliminar esta publicação?')) return
    
    try {
      const { error } = await supabase
        .from('posts')
        .update({ is_deleted: true })
        .eq('id', post.id)

      if (error) throw error

      if (onDelete) onDelete(post.id)
    } catch (err) {
      alert('Erro ao eliminar publicação.')
    }
  }

  // Parse text hashtags/mentions
  const renderCaption = (text: string) => {
    if (!text) return null
    const words = text.split(/(\s+)/)
    return words.map((word, i) => {
      if (word.startsWith('#')) {
        const cleanTag = word.replace(/[^a-zA-Z0-9_]/g, '')
        return (
          <Link key={i} href={`/hashtag/${cleanTag.toLowerCase()}`} className="text-primary hover:underline font-semibold">
            {word}
          </Link>
        )
      }
      if (word.startsWith('@')) {
        const cleanUsername = word.replace(/[^a-zA-Z0-9_]/g, '')
        return (
          <Link key={i} href={`/profile/${cleanUsername}`} className="text-primary hover:underline font-semibold">
            {word}
          </Link>
        )
      }
      return word
    })
  }

  return (
    <article className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-shadow">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 shrink-0">
        <div className="flex items-center gap-3">
          <Link href={`/profile/${post.profile.username}`}>
            <Avatar
              src={post.profile.avatar_url}
              alt={post.profile.display_name}
              isOnline={post.profile.is_online}
            />
          </Link>
          <div>
            <div className="flex items-center gap-1.5">
              <Link href={`/profile/${post.profile.username}`} className="font-semibold text-sm hover:underline text-foreground">
                {post.profile.display_name}
              </Link>
              {post.profile.is_verified && (
                <span className="badge-verified" title="Verificado">✓</span>
              )}
              <span className="text-xs text-muted-foreground">@{post.profile.username}</span>
            </div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span>{formatDate(new Date(post.created_at))}</span>
              {post.location && (
                <span className="flex items-center gap-0.5">
                  <MapPin className="w-3 h-3 text-primary" />
                  <span className="truncate max-w-[120px]">{post.location}</span>
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Header Right Actions */}
        <div className="flex items-center gap-2">
          {!isOwnPost && (
            <button
              onClick={handleFollow}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                isFollowing 
                  ? 'border border-border text-foreground hover:bg-accent' 
                  : 'bg-primary/10 text-primary hover:bg-primary/20'
              }`}
            >
              {isFollowing ? 'A seguir' : 'Seguir'}
            </button>
          )}
          
          <div className="relative">
            <button
              onClick={() => setShowOptionsMenu(!showOptionsMenu)}
              className="p-1 rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
            >
              <MoreHorizontal className="w-5 h-5" />
            </button>

            {showOptionsMenu && (
              <div className="absolute right-0 mt-1 w-48 bg-card border border-border rounded-xl shadow-lg z-10 overflow-hidden py-1">
                <button
                  onClick={handleCopyLink}
                  className="w-full text-left px-4 py-2 text-sm text-foreground hover:bg-accent flex items-center gap-2"
                >
                  <Share2 className="w-4 h-4" />
                  <span>Copiar link</span>
                </button>
                {isOwnPost ? (
                  <button
                    onClick={handleDelete}
                    className="w-full text-left px-4 py-2 text-sm text-red-500 hover:bg-red-500/10 flex items-center gap-2"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Eliminar publicação</span>
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      setShowReportModal(true)
                      setShowOptionsMenu(false)
                    }}
                    className="w-full text-left px-4 py-2 text-sm text-red-500 hover:bg-red-500/10 flex items-center gap-2"
                  >
                    <AlertTriangle className="w-4 h-4" />
                    <span>Denunciar</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Media display */}
      {mediaList.length > 0 && (
        <div className="relative bg-black aspect-square flex items-center justify-center overflow-hidden">
          {mediaList.map((media, i) => {
            const isVisible = i === currentMediaIndex
            if (!isVisible) return null

            if (media.type === 'video') {
              const videoUrl = getStorageUrl('videos', media.url)
              return (
                <div key={media.id} className="relative w-full h-full">
                  <video
                    src={videoUrl}
                    className="w-full h-full object-contain"
                    controls
                    loop
                    muted={videoMuted}
                    autoPlay
                  />
                  <button
                    onClick={() => setVideoMuted(!videoMuted)}
                    className="absolute bottom-4 right-4 p-2 bg-black/60 hover:bg-black text-white rounded-full transition-colors z-10"
                  >
                    {videoMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  </button>
                </div>
              )
            }

            const imageUrl = getStorageUrl('posts', media.url)
            return (
              <div key={media.id} className="relative w-full h-full">
                <Image
                  src={imageUrl}
                  alt="Mídia da publicação"
                  fill
                  sizes="(max-width: 768px) 100vw, 600px"
                  className="object-contain"
                  unoptimized={imageUrl.endsWith('.gif')}
                />
              </div>
            )
          })}

          {/* Carousel indicators */}
          {mediaList.length > 1 && (
            <>
              {/* Prev button */}
              {currentMediaIndex > 0 && (
                <button
                  onClick={() => setCurrentMediaIndex(currentMediaIndex - 1)}
                  className="absolute left-2 top-1/2 -translate-y-1/2 p-2 bg-black/50 hover:bg-black/75 text-white rounded-full transition-all"
                >
                  ‹
                </button>
              )}
              {/* Next button */}
              {currentMediaIndex < mediaList.length - 1 && (
                <button
                  onClick={() => setCurrentMediaIndex(currentMediaIndex + 1)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-2 bg-black/50 hover:bg-black/75 text-white rounded-full transition-all"
                >
                  ›
                </button>
              )}
              {/* Pagination Dots */}
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-1.5">
                {mediaList.map((_, dotIndex) => (
                  <div
                    key={dotIndex}
                    className={`w-1.5 h-1.5 rounded-full transition-colors ${
                      dotIndex === currentMediaIndex ? 'bg-white' : 'bg-white/40'
                    }`}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* Action Bar */}
      <div className="px-4 py-2.5 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-4">
          {/* Like */}
          <button
            onClick={handleLike}
            className={`like-btn p-1 text-muted-foreground hover:text-red-500 transition-colors flex items-center gap-1 ${
              isLiked ? 'text-red-500' : ''
            }`}
          >
            <Heart className={`w-6 h-6 ${isLiked ? 'fill-current' : ''}`} />
            {likesCount > 0 && <span className="text-sm font-semibold">{likesCount}</span>}
          </button>

          {/* Comment toggle */}
          <button
            onClick={() => setShowComments(!showComments)}
            className="p-1 text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1"
          >
            <MessageCircle className="w-6 h-6" />
            {commentsCount > 0 && <span className="text-sm font-semibold">{commentsCount}</span>}
          </button>

          {/* Repost */}
          <button
            onClick={handleRepost}
            className={`p-1 text-muted-foreground hover:text-green-500 transition-colors flex items-center gap-1 ${
              isReposted ? 'text-green-500' : ''
            }`}
            title="Republicar"
          >
            <Repeat className="w-6 h-6" />
          </button>
        </div>

        {/* Save */}
        <button
          onClick={handleSave}
          className={`p-1 text-muted-foreground hover:text-foreground transition-colors ${
            isSaved ? 'text-primary' : ''
          }`}
          title="Guardar"
        >
          <Bookmark className={`w-6 h-6 ${isSaved ? 'fill-current' : ''}`} />
        </button>
      </div>

      {/* Caption & Metadata */}
      {post.caption && (
        <div className="px-4 pb-3">
          <p className="text-sm text-foreground leading-relaxed">
            <Link href={`/profile/${post.profile.username}`} className="font-bold mr-2 hover:underline">
              {post.profile.username}
            </Link>
            {renderCaption(post.caption)}
          </p>
        </div>
      )}

      {/* Comments section */}
      {showComments && (
        <div className="px-4 pb-4 border-t border-border/40 bg-accent/5 dark:bg-accent/[0.02]">
          <CommentSection
            postId={post.id}
            currentUserId={currentUserId}
          />
        </div>
      )}

      {/* Report Modal */}
      {showReportModal && (
        <ReportModal
          isOpen={showReportModal}
          onClose={() => setShowReportModal(false)}
          postId={post.id}
          reporterId={currentUserId}
        />
      )}
    </article>
  )
}
