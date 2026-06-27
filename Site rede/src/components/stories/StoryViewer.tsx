'use client'

import React, { useState, useEffect, useRef } from 'react'
import Image from 'next/image'
import { createClient } from '@/lib/supabase/client'
import { Avatar } from '@/components/ui/Avatar'
import { X, Send, Heart, Flame, Laugh, Frown, Sparkles, AlertCircle } from 'lucide-react'
import { getStorageUrl } from '@/lib/utils'

interface StoryViewerProps {
  userGroups: any[] // Array of { profile: Profile, stories: Story[] }
  initialGroupIndex: number
  currentUserId: string
  onClose: () => void
}

export function StoryViewer({ userGroups, initialGroupIndex, currentUserId, onClose }: StoryViewerProps) {
  const supabase = createClient()
  
  const [groupIndex, setGroupIndex] = useState(initialGroupIndex)
  const [storyIndex, setStoryIndex] = useState(0)
  
  const [replyText, setReplyText] = useState('')
  const [sendingReply, setSendingReply] = useState(false)
  const [progress, setProgress] = useState(0)

  const activeGroup = userGroups[groupIndex]
  const activeStory = activeGroup?.stories[storyIndex]
  
  const progressTimerRef = useRef<NodeJS.Timeout | null>(null)
  const storyDuration = (activeStory?.duration || 5) * 1000 // duration in ms

  // Mark story as viewed
  const markStoryAsViewed = async (storyId: string) => {
    try {
      await supabase
        .from('story_views')
        .insert({
          story_id: storyId,
          viewer_id: currentUserId
        })
        .onConflict('story_id, viewer_id')
        .ignore()
    } catch (err) {
      console.error(err)
    }
  }

  // Handle navigation
  const nextStory = () => {
    if (storyIndex < activeGroup.stories.length - 1) {
      setStoryIndex(storyIndex + 1)
      setProgress(0)
    } else if (groupIndex < userGroups.length - 1) {
      setGroupIndex(groupIndex + 1)
      setStoryIndex(0)
      setProgress(0)
    } else {
      onClose()
    }
  }

  const prevStory = () => {
    if (storyIndex > 0) {
      setStoryIndex(storyIndex - 1)
      setProgress(0)
    } else if (groupIndex > 0) {
      setGroupIndex(groupIndex - 1)
      // Go to last story of previous group
      setStoryIndex(userGroups[groupIndex - 1].stories.length - 1)
      setProgress(0)
    } else {
      // Re-start current story
      setProgress(0)
    }
  }

  // Handle story progress timer
  useEffect(() => {
    if (!activeStory) return

    markStoryAsViewed(activeStory.id)

    setProgress(0)
    const intervalTime = 100 // update every 100ms
    const step = (intervalTime / storyDuration) * 100

    if (progressTimerRef.current) clearInterval(progressTimerRef.current)

    progressTimerRef.current = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          clearInterval(progressTimerRef.current!)
          nextStory()
          return 100
        }
        return prev + step
      })
    }, intervalTime)

    return () => {
      if (progressTimerRef.current) clearInterval(progressTimerRef.current)
    }
  }, [groupIndex, storyIndex, activeStory])

  if (!activeStory) return null

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!replyText.trim()) return

    setSendingReply(true)
    try {
      // Send comment/message on story (simulate sending direct message notification)
      await supabase
        .from('notifications')
        .insert({
          user_id: activeStory.user_id,
          actor_id: currentUserId,
          type: 'story_reply',
          story_id: activeStory.id
        })
      
      setReplyText('')
      alert('Resposta enviada!')
    } catch (err) {
      console.error(err)
    } finally {
      setSendingReply(false)
    }
  }

  const handleReact = async (reactionType: string) => {
    try {
      // Check if already reacted
      const { data: existing } = await supabase
        .from('story_reactions')
        .select('id')
        .eq('story_id', activeStory.id)
        .eq('user_id', currentUserId)
        .maybeSingle()

      if (existing) {
        // Update reaction
        await supabase
          .from('story_reactions')
          .update({ reaction: reactionType })
          .eq('id', existing.id)
      } else {
        // Insert new reaction
        await supabase
          .from('story_reactions')
          .insert({
            story_id: activeStory.id,
            user_id: currentUserId,
            reaction: reactionType
          })
        
        // Notify story owner
        await supabase
          .from('notifications')
          .insert({
            user_id: activeStory.user_id,
            actor_id: currentUserId,
            type: 'story_reaction',
            story_id: activeStory.id
          })
      }
      alert('Reagiste ao story!')
    } catch (err) {
      console.error(err)
    }
  }

  const mediaUrl = getStorageUrl('stories', activeStory.media_url)

  const emojis = [
    { type: 'love', icon: Heart, color: 'text-red-500 fill-current' },
    { type: 'fire', icon: Flame, color: 'text-orange-500 fill-current' },
    { type: 'laugh', icon: Laugh, color: 'text-yellow-500' },
    { type: 'sad', icon: Frown, color: 'text-blue-500' },
    { type: 'wow', icon: Sparkles, color: 'text-purple-500' },
    { type: 'angry', icon: AlertCircle, color: 'text-red-600' }
  ]

  return (
    <div className="fixed inset-0 z-50 bg-black flex items-center justify-center select-none animate-fade-in">
      {/* Click zones for navigation */}
      <div className="absolute inset-0 flex">
        <div className="w-1/3 h-full cursor-left z-10" onClick={prevStory} />
        <div className="w-1/3 h-full cursor-pointer z-10" onClick={nextStory} />
        <div className="w-1/3 h-full cursor-right z-10" onClick={nextStory} />
      </div>

      <div className="relative w-full max-w-lg h-full sm:h-[95vh] sm:rounded-2xl overflow-hidden flex flex-col justify-between bg-black z-20">
        
        {/* Top Indicators & Header */}
        <div className="absolute top-0 left-0 right-0 p-4 bg-gradient-to-b from-black/80 to-transparent z-30">
          
          {/* Progress Bars */}
          <div className="flex gap-1 mb-4">
            {activeGroup.stories.map((story: any, idx: number) => {
              let width = '0%'
              if (idx < storyIndex) width = '100%'
              if (idx === storyIndex) width = `${progress}%`

              return (
                <div key={story.id} className="flex-1 h-1 bg-white/20 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-white transition-all duration-100 ease-linear"
                    style={{ width }}
                  />
                </div>
              )
            })}
          </div>

          {/* User details */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Avatar
                src={activeGroup.profile.avatar_url}
                alt={activeGroup.profile.display_name}
                size="sm"
              />
              <div>
                <span className="font-bold text-sm text-white hover:underline">
                  {activeGroup.profile.display_name}
                </span>
                <span className="text-xs text-white/70 ml-1.5">@{activeGroup.profile.username}</span>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-1 rounded-full bg-black/40 hover:bg-black/60 text-white z-40"
            >
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>

        {/* Media display */}
        <div className="flex-1 w-full h-full flex items-center justify-center relative">
          {activeStory.media_type === 'video' ? (
            <video
              src={mediaUrl}
              className="w-full max-h-full object-contain"
              autoPlay
              muted
              playsInline
            />
          ) : (
            <Image
              src={mediaUrl}
              alt="Story mídia"
              fill
              className="object-contain"
              sizes="(max-width: 768px) 100vw, 500px"
              priority
            />
          )}
        </div>

        {/* Bottom Reactions & Reply */}
        <div className="p-4 bg-gradient-to-t from-black/90 to-transparent z-30 shrink-0">
          
          {/* Reaction badges */}
          <div className="flex items-center justify-around gap-2 mb-4">
            {emojis.map((emoji) => {
              const Icon = emoji.icon
              return (
                <button
                  key={emoji.type}
                  onClick={() => handleReact(emoji.type)}
                  className="p-2.5 rounded-full bg-white/10 hover:bg-white/20 active:scale-90 transition-all text-white"
                >
                  <Icon className={`w-5 h-5 ${emoji.color}`} />
                </button>
              )
            })}
          </div>

          {/* Reply form */}
          {activeStory.user_id !== currentUserId && (
            <form onSubmit={handleSendReply} className="flex items-center gap-2">
              <input
                type="text"
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Enviar mensagem..."
                className="flex-1 px-4 py-2.5 rounded-full border border-white/20 bg-white/10 text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent text-sm"
                disabled={sendingReply}
              />
              <button
                type="submit"
                disabled={sendingReply || !replyText.trim()}
                className="p-2.5 rounded-full bg-white text-black hover:bg-white/90 active:scale-95 transition-all"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
