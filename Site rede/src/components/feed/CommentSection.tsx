'use client'

import React, { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { Heart, Reply, Trash2, Send, Loader2 } from 'lucide-react'
import { Comment } from '@/types/database'
import { formatDate } from '@/lib/utils'
import Link from 'next/link'

interface CommentSectionProps {
  postId: string
  currentUserId: string
}

export function CommentSection({ postId, currentUserId }: CommentSectionProps) {
  const supabase = createClient()
  
  const [comments, setComments] = useState<Comment[]>([])
  const [loading, setLoading] = useState(true)
  const [newComment, setNewComment] = useState('')
  const [submitting, setSubmitting] = useState(false)
  
  // Reply states
  const [replyingTo, setReplyingTo] = useState<Comment | null>(null)
  
  // Liked comments tracker
  const [likedComments, setLikedComments] = useState<Record<string, boolean>>({})

  // Fetch comments
  const fetchComments = async () => {
    try {
      // Fetch all comments for post
      const { data, error } = await supabase
        .from('comments')
        .select(`
          *,
          profile:profiles(*)
        `)
        .eq('post_id', postId)
        .eq('is_deleted', false)
        .order('created_at', { ascending: true })

      if (error) throw error

      const rawComments = (data || []) as any[]

      // Fetch user's likes for comments
      const { data: likesData } = await supabase
        .from('likes')
        .select('comment_id')
        .eq('user_id', currentUserId)
        .not('comment_id', 'is', null)

      const likedMap: Record<string, boolean> = {}
      likesData?.forEach(l => {
        if (l.comment_id) likedMap[l.comment_id] = true
      })
      setLikedComments(likedMap)

      // Organize hierarchy: separate parents from replies
      const parentComments = rawComments.filter(c => !c.parent_id)
      const replies = rawComments.filter(c => c.parent_id)

      const structured = parentComments.map(parent => {
        return {
          ...parent,
          replies: replies.filter(r => r.parent_id === parent.id)
        }
      })

      setComments(structured as Comment[])
    } catch (err) {
      console.error('Erro ao buscar comentários:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchComments()
  }, [postId])

  // Handle submit comment/reply
  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newComment.trim()) return

    setSubmitting(true)

    try {
      const payload: any = {
        post_id: postId,
        user_id: currentUserId,
        content: newComment.trim()
      }

      if (replyingTo) {
        // Nested replies point to the root comment (1 level deep max for simpler UI layout)
        payload.parent_id = replyingTo.parent_id || replyingTo.id
      }

      const { data, error } = await supabase
        .from('comments')
        .insert(payload)
        .select(`
          *,
          profile:profiles(*)
        `)
        .single()

      if (error) throw error

      // Optimistic update of local comments list
      await fetchComments()

      setNewComment('')
      setReplyingTo(null)
    } catch (err) {
      console.error('Erro ao adicionar comentário:', err)
    } finally {
      setSubmitting(false)
    }
  }

  // Handle comment like/unlike
  const handleLikeComment = async (commentId: string) => {
    const isLiked = likedComments[commentId]
    
    // Optimistic toggle
    setLikedComments(prev => ({
      ...prev,
      [commentId]: !isLiked
    }))
    
    setComments(prev => 
      prev.map(c => {
        if (c.id === commentId) {
          return { ...c, likes_count: Math.max(0, c.likes_count + (isLiked ? -1 : 1)) }
        }
        if (c.replies) {
          return {
            ...c,
            replies: c.replies.map(r => r.id === commentId ? { ...r, likes_count: Math.max(0, r.likes_count + (isLiked ? -1 : 1)) } : r)
          }
        }
        return c
      })
    )

    try {
      if (isLiked) {
        await supabase
          .from('likes')
          .delete()
          .eq('user_id', currentUserId)
          .eq('comment_id', commentId)
      } else {
        await supabase
          .from('likes')
          .insert({
            user_id: currentUserId,
            comment_id: commentId
          })
      }
    } catch (err) {
      // Revert if error
      setLikedComments(prev => ({
        ...prev,
        [commentId]: isLiked
      }))
    }
  }

  // Delete comment
  const handleDeleteComment = async (commentId: string) => {
    if (!confirm('Tens a certeza que desejas eliminar este comentário?')) return

    try {
      const { error } = await supabase
        .from('comments')
        .update({ is_deleted: true })
        .eq('id', commentId)

      if (error) throw error

      await fetchComments()
    } catch (err) {
      console.error('Erro ao eliminar comentário:', err)
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-6">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    )
  }

  // Render single comment item
  const renderCommentItem = (comment: Comment, isReply = false) => {
    const isLiked = likedComments[comment.id]
    const hasDeletePermission = comment.user_id === currentUserId

    return (
      <div key={comment.id} className={`flex gap-3 group/comment ${isReply ? 'ml-12 mt-3 pl-2 border-l border-border' : 'mt-4'}`}>
        <Link href={`/profile/${comment.profile.username}`}>
          <Avatar
            src={comment.profile.avatar_url}
            alt={comment.profile.display_name}
            size="sm"
          />
        </Link>
        <div className="flex-1 min-w-0">
          <div className="bg-accent/40 dark:bg-accent/25 rounded-2xl px-4 py-2.5 inline-block max-w-full">
            <div className="flex items-center gap-1.5 mb-0.5">
              <Link
                href={`/profile/${comment.profile.username}`}
                className="text-xs font-bold hover:underline text-foreground"
              >
                {comment.profile.display_name}
              </Link>
              <span className="text-[10px] text-muted-foreground">@{comment.profile.username}</span>
            </div>
            <p className="text-sm text-foreground break-words whitespace-pre-wrap leading-relaxed">{comment.content}</p>
          </div>

          <div className="flex items-center gap-4 mt-1 pl-2 text-xs text-muted-foreground">
            <span>{formatDate(new Date(comment.created_at))}</span>
            <button
              onClick={() => handleLikeComment(comment.id)}
              className={`flex items-center gap-1 hover:text-red-500 transition-colors ${
                isLiked ? 'text-red-500 font-medium' : ''
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${isLiked ? 'fill-current' : ''}`} />
              <span>{comment.likes_count > 0 ? comment.likes_count : 'Gostar'}</span>
            </button>
            {!isReply && (
              <button
                onClick={() => setReplyingTo(comment)}
                className="flex items-center gap-1 hover:text-primary transition-colors"
              >
                <Reply className="w-3.5 h-3.5" />
                <span>Responder</span>
              </button>
            )}
            {hasDeletePermission && (
              <button
                onClick={() => handleDeleteComment(comment.id)}
                className="opacity-0 group-hover/comment:opacity-100 flex items-center gap-1 text-red-500/80 hover:text-red-500 transition-all"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Eliminar</span>
              </button>
            )}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Comments List */}
      <div className="max-h-[400px] overflow-y-auto pr-1 space-y-4">
        {comments.length === 0 ? (
          <p className="text-center text-sm text-muted-foreground py-6">
            Nenhum comentário ainda. Sê o primeiro a comentar!
          </p>
        ) : (
          comments.map((comment) => (
            <div key={comment.id} className="border-b border-border/30 pb-4 last:border-b-0">
              {renderCommentItem(comment)}
              
              {/* Replies */}
              {comment.replies && comment.replies.length > 0 && (
                <div className="space-y-1">
                  {comment.replies.map((reply) => renderCommentItem(reply, true))}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Input container */}
      <form onSubmit={handleAddComment} className="border-t border-border pt-4">
        {replyingTo && (
          <div className="mb-2 p-2 bg-accent/40 rounded-xl flex items-center justify-between text-xs">
            <span>
              A responder a <span className="font-semibold">@{replyingTo.profile.username}</span>
            </span>
            <button
              type="button"
              onClick={() => setReplyingTo(null)}
              className="text-red-500 hover:underline font-semibold"
            >
              Cancelar
            </button>
          </div>
        )}

        <div className="flex items-center gap-2">
          <input
            type="text"
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            placeholder={replyingTo ? 'Escreve uma resposta...' : 'Escreve um comentário...'}
            className="flex-1 px-4 py-2.5 rounded-xl border border-border bg-card text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all text-sm"
            disabled={submitting}
            maxLength={500}
            required
          />
          <button
            type="submit"
            disabled={submitting || !newComment.trim()}
            className="p-2.5 rounded-xl text-white bg-brand-gradient hover:opacity-90 active:scale-95 transition-all disabled:opacity-50"
          >
            {submitting ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <Send className="w-5 h-5" />
            )}
          </button>
        </div>
      </form>
    </div>
  )
}
