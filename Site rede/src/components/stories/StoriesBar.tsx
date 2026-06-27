'use client'

import React, { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Avatar } from '@/components/ui/Avatar'
import { Plus, Loader2 } from 'lucide-react'
import { StoryViewer } from '@/components/stories/StoryViewer'
import { CreateStoryModal } from '@/components/stories/CreateStoryModal'
import { Profile } from '@/types/database'

interface StoriesBarProps {
  profile: Profile
}

export function StoriesBar({ profile }: StoriesBarProps) {
  const supabase = createClient()
  
  const [loading, setLoading] = useState(true)
  const [usersWithStories, setUsersWithStories] = useState<any[]>([])
  
  // Modals state
  const [selectedUserIndex, setSelectedUserIndex] = useState<number | null>(null)
  const [isCreateOpen, setIsCreateOpen] = useState(false)

  // Fetch stories
  const fetchStories = async () => {
    try {
      // Get list of users followed
      const { data: followings } = await supabase
        .from('followers')
        .select('following_id')
        .eq('follower_id', profile.id)

      const followedIds = (followings || []).map(f => f.following_id)
      
      // Include own user ID so you see your own stories
      const targetUserIds = [profile.id, ...followedIds]

      // Fetch stories that have not expired yet
      const { data: storiesData, error } = await supabase
        .from('stories')
        .select(`
          *,
          profile:profiles(*)
        `)
        .in('user_id', targetUserIds)
        .gt('expires_at', new Date().toISOString())
        .order('created_at', { ascending: true })

      if (error) throw error

      const rawStories = storiesData || []

      // Group stories by user
      const grouped: Record<string, { profile: Profile; stories: any[]; hasUnseen: boolean }> = {}
      
      // Fetch seen story IDs by current user
      const { data: viewsData } = await supabase
        .from('story_views')
        .select('story_id')
        .eq('viewer_id', profile.id)
      
      const seenStoryIds = new Set((viewsData || []).map(v => v.story_id))

      rawStories.forEach((story: any) => {
        const userId = story.user_id
        if (!grouped[userId]) {
          grouped[userId] = {
            profile: story.profile,
            stories: [],
            hasUnseen: false
          }
        }

        const isSeen = seenStoryIds.has(story.id)
        grouped[userId].stories.push({
          ...story,
          isSeen
        })

        if (!isSeen && userId !== profile.id) {
          grouped[userId].hasUnseen = true
        }
      })

      // Sort: Current user first, then users with unseen stories, then others
      const sortedUsers = Object.values(grouped).sort((a: any, b: any) => {
        if (a.profile.id === profile.id) return -1
        if (b.profile.id === profile.id) return 1
        if (a.hasUnseen && !b.hasUnseen) return -1
        if (!a.hasUnseen && b.hasUnseen) return 1
        return 0
      })

      setUsersWithStories(sortedUsers)
    } catch (err) {
      console.error('Erro ao carregar stories:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchStories()
  }, [profile.id])

  if (loading) {
    return (
      <div className="flex items-center gap-4 py-4 px-2 overflow-x-auto scrollbar-hide shrink-0">
        <Loader2 className="w-5 h-5 animate-spin text-primary" />
      </div>
    )
  }

  // Find own stories
  const ownStoryGroup = usersWithStories.find(u => u.profile.id === profile.id)
  const hasOwnStories = ownStoryGroup && ownStoryGroup.stories.length > 0

  return (
    <div className="flex items-center gap-4 py-4 px-4 overflow-x-auto scrollbar-hide bg-card border border-border rounded-2xl shrink-0">
      {/* Own avatar + Create Story button */}
      <div className="flex flex-col items-center shrink-0">
        <div className="relative cursor-pointer" onClick={() => hasOwnStories ? setSelectedUserIndex(0) : setIsCreateOpen(true)}>
          <Avatar
            src={profile.avatar_url}
            alt={profile.display_name}
            size="lg"
            hasStory={hasOwnStories}
          />
          <button
            onClick={(e) => {
              e.stopPropagation()
              setIsCreateOpen(true)
            }}
            className="absolute bottom-0 right-0 p-1 bg-primary text-white rounded-full border-2 border-background hover:scale-105 active:scale-95 transition-all"
            title="Criar Story"
          >
            <Plus className="w-3.5 h-3.5 stroke-[3]" />
          </button>
        </div>
        <span className="text-xs text-muted-foreground mt-1.5 font-medium max-w-[65px] truncate">
          O teu story
        </span>
      </div>

      {/* Other users' stories */}
      {usersWithStories
        .filter(group => group.profile.id !== profile.id)
        .map((group, index) => {
          // Adjust index since we filtered out profile.id from loop
          const actualIndex = usersWithStories.findIndex(u => u.profile.id === group.profile.id)

          return (
            <button
              key={group.profile.id}
              onClick={() => setSelectedUserIndex(actualIndex)}
              className="flex flex-col items-center shrink-0 focus:outline-none"
            >
              <Avatar
                src={group.profile.avatar_url}
                alt={group.profile.display_name}
                size="lg"
                hasStory={true}
                className={group.hasUnseen ? 'ring-2 ring-primary ring-offset-2 ring-offset-background' : 'ring-2 ring-border/50 ring-offset-2 ring-offset-background'}
              />
              <span className="text-xs mt-1.5 font-medium max-w-[70px] truncate">
                {group.profile.username}
              </span>
            </button>
          )}
        )}

      {/* Story Viewer Modal */}
      {selectedUserIndex !== null && (
        <StoryViewer
          userGroups={usersWithStories}
          initialGroupIndex={selectedUserIndex}
          currentUserId={profile.id}
          onClose={() => {
            setSelectedUserIndex(null)
            fetchStories()
          }}
        />
      )}

      {/* Create Story Modal */}
      {isCreateOpen && (
        <CreateStoryModal
          isOpen={isCreateOpen}
          onClose={() => setIsCreateOpen(false)}
          onSuccess={() => {
            setIsCreateOpen(false)
            fetchStories()
          }}
        />
      )}
    </div>
  )
}
