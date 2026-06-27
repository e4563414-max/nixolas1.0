// ─────────────────────────────────────────────────────────────────────────────
// Union / Enum types
// ─────────────────────────────────────────────────────────────────────────────

export type PostType = 'text' | 'photo' | 'video' | 'gif'

export type NotificationType =
  | 'like_post'
  | 'like_comment'
  | 'comment'
  | 'reply'
  | 'follow'
  | 'follow_request'
  | 'follow_accepted'
  | 'mention_post'
  | 'mention_comment'
  | 'repost'
  | 'story_like'
  | 'story_reaction'
  | 'story_mention'
  | 'admin_warning'
  | 'admin_ban'
  | 'badge_awarded'
  | 'post_featured'

export type ReportReason =
  | 'spam'
  | 'harassment'
  | 'inappropriate'
  | 'fake'
  | 'violence'
  | 'hate_speech'
  | 'self_harm'
  | 'copyright'
  | 'other'

export type FollowRequestStatus = 'pending' | 'accepted' | 'rejected'

export type ReportStatus = 'pending' | 'reviewed' | 'resolved' | 'dismissed'

export type BanType = 'temporary' | 'permanent' | 'shadow'

export type UserRole = 'user' | 'moderator' | 'admin' | 'owner'

export type BadgeType =
  | 'verified'
  | 'star'
  | 'creator'
  | 'early_adopter'
  | 'moderator'
  | 'admin'
  | 'custom'

export type MediaType = 'image' | 'video' | 'gif' | 'audio'

// ─────────────────────────────────────────────────────────────────────────────
// Core table types
// ─────────────────────────────────────────────────────────────────────────────

export interface Profile {
  id: string
  username: string
  display_name: string
  avatar_url: string | null
  cover_url: string | null
  bio: string | null
  is_private: boolean
  is_verified: boolean
  is_admin: boolean
  followers_count: number
  following_count: number
  posts_count: number
  created_at: string
  last_seen: string | null
  is_online: boolean
  role: UserRole
  badge_type: BadgeType | null
  username_changed_at: string | null
}

export interface PostMedia {
  id: string
  post_id: string
  url: string
  type: MediaType
  order: number
  width: number | null
  height: number | null
  duration: number | null
  thumbnail_url: string | null
  created_at: string
}

export interface Post {
  id: string
  user_id: string
  caption: string | null
  type: PostType
  location: string | null
  likes_count: number
  comments_count: number
  reposts_count: number
  saves_count: number
  views_count: number
  is_deleted: boolean
  created_at: string
  updated_at: string
  // Joined relations
  profile: Profile
  media?: PostMedia[]
  is_liked?: boolean
  is_saved?: boolean
  is_reposted?: boolean
}

export interface Comment {
  id: string
  post_id: string
  user_id: string
  parent_id: string | null
  content: string
  likes_count: number
  is_deleted: boolean
  created_at: string
  // Joined relations
  profile: Profile
  replies?: Comment[]
  is_liked?: boolean
}

export interface Like {
  id: string
  user_id: string
  post_id: string | null
  comment_id: string | null
  created_at: string
}

export interface Follower {
  id: string
  follower_id: string
  following_id: string
  created_at: string
}

export interface FollowRequest {
  id: string
  requester_id: string
  target_id: string
  status: FollowRequestStatus
  created_at: string
  // Joined
  requester?: Profile
  target?: Profile
}

export interface Notification {
  id: string
  user_id: string
  actor_id: string
  type: NotificationType
  post_id: string | null
  comment_id: string | null
  story_id: string | null
  is_read: boolean
  created_at: string
  // Joined
  actor: Profile
  post?: Pick<Post, 'id' | 'type' | 'caption'> & { media?: PostMedia[] }
}

export interface Story {
  id: string
  user_id: string
  media_url: string
  media_type: MediaType
  duration: number
  views_count: number
  created_at: string
  expires_at: string
  // Joined
  profile: Profile
  has_viewed?: boolean
  reactions?: StoryReaction[]
}

export interface StoryView {
  id: string
  story_id: string
  viewer_id: string
  created_at: string
}

export interface StoryReaction {
  id: string
  story_id: string
  user_id: string
  reaction: string
  created_at: string
  // Joined
  profile?: Profile
}

export interface Hashtag {
  id: string
  name: string
  posts_count: number
  is_trending: boolean
  created_at: string
}

export interface PostHashtag {
  id: string
  post_id: string
  hashtag_id: string
}

export interface SavedPost {
  id: string
  user_id: string
  post_id: string
  created_at: string
  // Joined
  post: Post
}

export interface Repost {
  id: string
  user_id: string
  post_id: string
  created_at: string
  // Joined
  post: Post
}

export interface Report {
  id: string
  reporter_id: string
  reported_user_id: string | null
  post_id: string | null
  comment_id: string | null
  reason: ReportReason
  description: string | null
  status: ReportStatus
  created_at: string
  // Joined
  reporter?: Profile
  reported_user?: Profile
  post?: Post
}

export interface Ban {
  id: string
  user_id: string
  admin_id: string
  reason: string
  type: BanType
  expires_at: string | null
  created_at: string
  // Joined
  user?: Profile
  admin?: Profile
}

export interface Badge {
  id: string
  name: string
  icon: string
  color: string
  description: string
}

export interface AdminLog {
  id: string
  admin_id: string
  action: string
  target_user_id: string | null
  details: Record<string, unknown> | null
  created_at: string
  // Joined
  admin?: Profile
  target_user?: Profile
}

// ─────────────────────────────────────────────────────────────────────────────
// Utility / derived types
// ─────────────────────────────────────────────────────────────────────────────

/** A post as it appears in the feed (always includes media array) */
export type FeedPost = Post & { media: PostMedia[] }

/** Profile card used in search results / suggestions */
export type ProfileCard = Pick<
  Profile,
  | 'id'
  | 'username'
  | 'display_name'
  | 'avatar_url'
  | 'is_verified'
  | 'badge_type'
  | 'is_private'
  | 'followers_count'
>

/** Minimal profile for mentions / tags */
export type MentionProfile = Pick<Profile, 'id' | 'username' | 'display_name' | 'avatar_url'>

/** Database row shape (snake_case) for Supabase queries */
export type Database = {
  public: {
    Tables: {
      profiles: { Row: Profile }
      posts: { Row: Omit<Post, 'profile' | 'media' | 'is_liked' | 'is_saved' | 'is_reposted'> }
      post_media: { Row: PostMedia }
      comments: { Row: Omit<Comment, 'profile' | 'replies' | 'is_liked'> }
      likes: { Row: Like }
      followers: { Row: Follower }
      follow_requests: { Row: FollowRequest }
      notifications: { Row: Omit<Notification, 'actor' | 'post'> }
      stories: { Row: Omit<Story, 'profile' | 'has_viewed' | 'reactions'> }
      story_views: { Row: StoryView }
      story_reactions: { Row: StoryReaction }
      hashtags: { Row: Hashtag }
      post_hashtags: { Row: PostHashtag }
      saved_posts: { Row: Omit<SavedPost, 'post'> }
      reposts: { Row: Omit<Repost, 'post'> }
      reports: { Row: Omit<Report, 'reporter' | 'reported_user' | 'post'> }
      bans: { Row: Omit<Ban, 'user' | 'admin'> }
      badges: { Row: Badge }
      admin_logs: { Row: Omit<AdminLog, 'admin' | 'target_user'> }
    }
  }
}
