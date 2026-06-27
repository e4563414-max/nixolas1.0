-- Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";
CREATE EXTENSION IF NOT EXISTS "unaccent";

-- Enums
CREATE TYPE post_type AS ENUM ('text', 'photo', 'video', 'gif');

CREATE TYPE notification_type AS ENUM (
  'follow', 
  'follow_request', 
  'follow_accepted', 
  'like', 
  'comment', 
  'reply', 
  'mention', 
  'repost', 
  'story_reaction', 
  'story_reply', 
  'report_accepted'
);

CREATE TYPE report_reason AS ENUM ('spam', 'harassment', 'inappropriate', 'fake', 'other');
CREATE TYPE report_status AS ENUM ('pending', 'reviewed', 'resolved', 'dismissed');
CREATE TYPE ban_type AS ENUM ('permanent', 'temporary', 'suspended');
CREATE TYPE user_role AS ENUM ('user', 'moderator', 'admin');
CREATE TYPE follow_request_status AS ENUM ('pending', 'accepted', 'rejected');
CREATE TYPE story_reaction_type AS ENUM ('love', 'fire', 'laugh', 'sad', 'wow', 'angry');

-- Table: profiles (extends auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  avatar_url TEXT,
  cover_url TEXT,
  bio TEXT CHECK (char_length(bio) <= 150),
  is_private BOOLEAN DEFAULT false NOT NULL,
  is_verified BOOLEAN DEFAULT false NOT NULL,
  is_admin BOOLEAN DEFAULT false NOT NULL,
  role user_role DEFAULT 'user'::user_role NOT NULL,
  followers_count INTEGER DEFAULT 0 NOT NULL,
  following_count INTEGER DEFAULT 0 NOT NULL,
  posts_count INTEGER DEFAULT 0 NOT NULL,
  stories_count INTEGER DEFAULT 0 NOT NULL,
  is_banned BOOLEAN DEFAULT false NOT NULL,
  is_online BOOLEAN DEFAULT false NOT NULL,
  last_seen TIMESTAMPTZ,
  username_changed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  CONSTRAINT username_length_check CHECK (char_length(username) >= 3 AND char_length(username) <= 30),
  CONSTRAINT username_format_check CHECK (username ~ '^[a-zA-Z0-9_]+$')
);

CREATE UNIQUE INDEX IF NOT EXISTS profiles_username_lower_idx ON public.profiles (LOWER(username));

-- Table: posts
CREATE TABLE IF NOT EXISTS public.posts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  type post_type DEFAULT 'text'::post_type NOT NULL,
  caption TEXT CHECK (char_length(caption) <= 2200),
  location TEXT,
  likes_count INTEGER DEFAULT 0 NOT NULL,
  comments_count INTEGER DEFAULT 0 NOT NULL,
  reposts_count INTEGER DEFAULT 0 NOT NULL,
  saves_count INTEGER DEFAULT 0 NOT NULL,
  views_count INTEGER DEFAULT 0 NOT NULL,
  is_deleted BOOLEAN DEFAULT false NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Table: post_media
CREATE TABLE IF NOT EXISTS public.post_media (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  post_id UUID REFERENCES public.posts(id) ON DELETE CASCADE NOT NULL,
  url TEXT NOT NULL,
  type TEXT CHECK (type IN ('image', 'video', 'gif')) NOT NULL,
  display_order INTEGER DEFAULT 0 NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Table: comments
CREATE TABLE IF NOT EXISTS public.comments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  post_id UUID REFERENCES public.posts(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  parent_id UUID REFERENCES public.comments(id) ON DELETE CASCADE,
  content TEXT NOT NULL CHECK (char_length(content) <= 500),
  likes_count INTEGER DEFAULT 0 NOT NULL,
  is_deleted BOOLEAN DEFAULT false NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Table: likes
CREATE TABLE IF NOT EXISTS public.likes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  post_id UUID REFERENCES public.posts(id) ON DELETE CASCADE,
  comment_id UUID REFERENCES public.comments(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  CONSTRAINT likes_post_or_comment CHECK (
    (post_id IS NOT NULL AND comment_id IS NULL) OR 
    (post_id IS NULL AND comment_id IS NOT NULL)
  ),
  CONSTRAINT likes_post_unique UNIQUE (user_id, post_id),
  CONSTRAINT likes_comment_unique UNIQUE (user_id, comment_id)
);

-- Table: followers
CREATE TABLE IF NOT EXISTS public.followers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  follower_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  following_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  CONSTRAINT followers_unique UNIQUE (follower_id, following_id),
  CONSTRAINT followers_no_self CHECK (follower_id <> following_id)
);

-- Table: follow_requests
CREATE TABLE IF NOT EXISTS public.follow_requests (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  requester_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  target_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  status follow_request_status DEFAULT 'pending'::follow_request_status NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  CONSTRAINT follow_requests_unique UNIQUE (requester_id, target_id),
  CONSTRAINT follow_requests_no_self CHECK (requester_id <> target_id)
);

-- Table: notifications
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  actor_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  type notification_type NOT NULL,
  post_id UUID REFERENCES public.posts(id) ON DELETE CASCADE,
  comment_id UUID REFERENCES public.comments(id) ON DELETE CASCADE,
  story_id UUID,
  is_read BOOLEAN DEFAULT false NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Table: stories
CREATE TABLE IF NOT EXISTS public.stories (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  media_url TEXT NOT NULL,
  media_type TEXT CHECK (media_type IN ('image', 'video')) NOT NULL,
  duration INTEGER DEFAULT 5 NOT NULL,
  views_count INTEGER DEFAULT 0 NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  expires_at TIMESTAMPTZ DEFAULT (now() + INTERVAL '24 hours') NOT NULL
);

-- Table: story_views
CREATE TABLE IF NOT EXISTS public.story_views (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  story_id UUID REFERENCES public.stories(id) ON DELETE CASCADE NOT NULL,
  viewer_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  viewed_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  CONSTRAINT story_views_unique UNIQUE (story_id, viewer_id)
);

-- Table: story_reactions
CREATE TABLE IF NOT EXISTS public.story_reactions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  story_id UUID REFERENCES public.stories(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  reaction story_reaction_type NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  CONSTRAINT story_reactions_unique UNIQUE (story_id, user_id)
);

-- Table: hashtags
CREATE TABLE IF NOT EXISTS public.hashtags (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT UNIQUE NOT NULL,
  posts_count INTEGER DEFAULT 0 NOT NULL,
  is_trending BOOLEAN DEFAULT false NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Table: post_hashtags
CREATE TABLE IF NOT EXISTS public.post_hashtags (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  post_id UUID REFERENCES public.posts(id) ON DELETE CASCADE NOT NULL,
  hashtag_id UUID REFERENCES public.hashtags(id) ON DELETE CASCADE NOT NULL,
  CONSTRAINT post_hashtags_unique UNIQUE (post_id, hashtag_id)
);

-- Table: saved_posts
CREATE TABLE IF NOT EXISTS public.saved_posts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  post_id UUID REFERENCES public.posts(id) ON DELETE CASCADE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  CONSTRAINT saved_posts_unique UNIQUE (user_id, post_id)
);

-- Table: reposts
CREATE TABLE IF NOT EXISTS public.reposts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  post_id UUID REFERENCES public.posts(id) ON DELETE CASCADE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  CONSTRAINT reposts_unique UNIQUE (user_id, post_id)
);

-- Table: reports
CREATE TABLE IF NOT EXISTS public.reports (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  reporter_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  reported_user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  post_id UUID REFERENCES public.posts(id) ON DELETE CASCADE,
  comment_id UUID REFERENCES public.comments(id) ON DELETE CASCADE,
  reason report_reason NOT NULL,
  description TEXT CHECK (char_length(description) <= 500),
  status report_status DEFAULT 'pending'::report_status NOT NULL,
  admin_notes TEXT,
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  reviewed_at TIMESTAMPTZ
);

-- Table: bans
CREATE TABLE IF NOT EXISTS public.bans (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  admin_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reason TEXT NOT NULL,
  type ban_type NOT NULL,
  expires_at TIMESTAMPTZ, -- NULL means permanent
  is_active BOOLEAN DEFAULT true NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Table: badges
CREATE TABLE IF NOT EXISTS public.badges (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  icon TEXT,
  color TEXT,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Table: user_badges
CREATE TABLE IF NOT EXISTS public.user_badges (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  badge_id UUID REFERENCES public.badges(id) ON DELETE CASCADE NOT NULL,
  awarded_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  CONSTRAINT user_badges_unique UNIQUE (user_id, badge_id)
);

-- Table: admin_logs
CREATE TABLE IF NOT EXISTS public.admin_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  admin_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  target_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  details JSONB,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Indices for performance
CREATE INDEX IF NOT EXISTS profiles_username_idx ON public.profiles (username);
CREATE INDEX IF NOT EXISTS profiles_created_at_idx ON public.profiles (created_at);
CREATE INDEX IF NOT EXISTS profiles_is_online_idx ON public.profiles (is_online);

CREATE INDEX IF NOT EXISTS posts_user_id_idx ON public.posts (user_id);
CREATE INDEX IF NOT EXISTS posts_created_at_idx ON public.posts (created_at);
CREATE INDEX IF NOT EXISTS posts_is_deleted_idx ON public.posts (is_deleted);

CREATE INDEX IF NOT EXISTS comments_post_id_idx ON public.comments (post_id);
CREATE INDEX IF NOT EXISTS comments_user_id_idx ON public.comments (user_id);
CREATE INDEX IF NOT EXISTS comments_parent_id_idx ON public.comments (parent_id);

CREATE INDEX IF NOT EXISTS likes_post_id_idx ON public.likes (post_id);
CREATE INDEX IF NOT EXISTS likes_comment_id_idx ON public.likes (comment_id);
CREATE INDEX IF NOT EXISTS likes_user_id_idx ON public.likes (user_id);

CREATE INDEX IF NOT EXISTS followers_follower_id_idx ON public.followers (follower_id);
CREATE INDEX IF NOT EXISTS followers_following_id_idx ON public.followers (following_id);

CREATE INDEX IF NOT EXISTS notifications_user_id_idx ON public.notifications (user_id);
CREATE INDEX IF NOT EXISTS notifications_is_read_idx ON public.notifications (is_read);
CREATE INDEX IF NOT EXISTS notifications_created_at_idx ON public.notifications (created_at);

CREATE INDEX IF NOT EXISTS stories_user_id_idx ON public.stories (user_id);
CREATE INDEX IF NOT EXISTS stories_expires_at_idx ON public.stories (expires_at);

CREATE INDEX IF NOT EXISTS hashtags_name_idx ON public.hashtags (name);
CREATE INDEX IF NOT EXISTS hashtags_posts_count_idx ON public.hashtags (posts_count DESC);

CREATE INDEX IF NOT EXISTS reports_status_idx ON public.reports (status);
CREATE INDEX IF NOT EXISTS reports_created_at_idx ON public.reports (created_at);

-- Full text search and Trigram search indices
CREATE INDEX IF NOT EXISTS posts_caption_fts_idx ON public.posts USING GIN (to_tsvector('portuguese', COALESCE(caption, '')));
CREATE INDEX IF NOT EXISTS profiles_username_tgm_idx ON public.profiles USING GIN (username gin_trgm_ops);
CREATE INDEX IF NOT EXISTS profiles_display_name_tgm_idx ON public.profiles USING GIN (display_name gin_trgm_ops);

-- Triggers & Functions

-- 1. Create profile on auth.users signup
CREATE OR REPLACE FUNCTION public.create_profile_on_signup()
RETURNS TRIGGER AS $$
DECLARE
  new_username TEXT;
  base_username TEXT;
  suffix_num INT;
  is_username_taken BOOLEAN;
BEGIN
  -- Generate username base from email (portion before @)
  base_username := LOWER(REGEXP_REPLACE(SPLIT_PART(NEW.email, '@', 1), '[^a-zA-Z0-9_]', '_', 'g'));
  
  -- Trim to max length constraint (30 chars) minus suffix buffer
  IF char_length(base_username) < 3 THEN
    base_username := base_username || '_user';
  END IF;
  
  IF char_length(base_username) > 25 THEN
    base_username := SUBSTRING(base_username FROM 1 FOR 25);
  END IF;

  new_username := base_username;
  is_username_taken := true;
  suffix_num := 0;

  -- Check and resolve username uniqueness loop
  WHILE is_username_taken LOOP
    IF suffix_num > 0 THEN
      new_username := base_username || suffix_num::text;
    END IF;
    
    SELECT EXISTS (
      SELECT 1 FROM public.profiles WHERE LOWER(username) = LOWER(new_username)
    ) INTO is_username_taken;
    
    suffix_num := suffix_num + 1;
  END LOOP;

  INSERT INTO public.profiles (
    id,
    username,
    display_name,
    avatar_url,
    is_admin,
    role
  ) VALUES (
    NEW.id,
    new_username,
    COALESCE(NEW.raw_user_meta_data->>'display_name', NEW.raw_user_meta_data->>'name', new_username),
    NEW.raw_user_meta_data->>'avatar_url',
    COALESCE((NEW.raw_user_meta_data->>'is_admin')::boolean, false),
    COALESCE((NEW.raw_user_meta_data->>'role')::user_role, 'user'::user_role)
  );

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.create_profile_on_signup();

-- 2. Update post counts on profiles
CREATE OR REPLACE FUNCTION public.update_post_counts()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.profiles
    SET posts_count = posts_count + 1
    WHERE id = NEW.user_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.profiles
    SET posts_count = GREATEST(0, posts_count - 1)
    WHERE id = OLD.user_id;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER on_post_added_removed
  AFTER INSERT OR DELETE ON public.posts
  FOR EACH ROW EXECUTE FUNCTION public.update_post_counts();

-- 3. Update follower and following counts
CREATE OR REPLACE FUNCTION public.update_follower_counts()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.profiles SET followers_count = followers_count + 1 WHERE id = NEW.following_id;
    UPDATE public.profiles SET following_count = following_count + 1 WHERE id = NEW.follower_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.profiles SET followers_count = GREATEST(0, followers_count - 1) WHERE id = OLD.following_id;
    UPDATE public.profiles SET following_count = GREATEST(0, following_count - 1) WHERE id = OLD.follower_id;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER on_follower_added_removed
  AFTER INSERT OR DELETE ON public.followers
  FOR EACH ROW EXECUTE FUNCTION public.update_follower_counts();

-- 4. Automatically convert accepted follow requests to follower relation
CREATE OR REPLACE FUNCTION public.update_follow_request_status()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status = 'accepted'::follow_request_status AND OLD.status = 'pending'::follow_request_status THEN
    INSERT INTO public.followers (follower_id, following_id)
    VALUES (NEW.requester_id, NEW.target_id)
    ON CONFLICT (follower_id, following_id) DO NOTHING;
    
    -- Insert notification for requester that request was accepted
    INSERT INTO public.notifications (user_id, actor_id, type)
    VALUES (NEW.requester_id, NEW.target_id, 'follow_accepted'::notification_type);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER on_follow_request_accepted
  AFTER UPDATE OF status ON public.follow_requests
  FOR EACH ROW EXECUTE FUNCTION public.update_follow_request_status();

-- 5. Auto-notify follow requests / follow
CREATE OR REPLACE FUNCTION public.create_follow_notification()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.notifications (user_id, actor_id, type)
  VALUES (NEW.following_id, NEW.follower_id, 'follow'::notification_type);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER on_new_follower_notification
  AFTER INSERT ON public.followers
  FOR EACH ROW EXECUTE FUNCTION public.create_follow_notification();

CREATE OR REPLACE FUNCTION public.create_follow_request_notification()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.notifications (user_id, actor_id, type)
  VALUES (NEW.target_id, NEW.requester_id, 'follow_request'::notification_type);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER on_new_follow_request_notification
  AFTER INSERT ON public.follow_requests
  FOR EACH ROW EXECUTE FUNCTION public.create_follow_request_notification();

-- 6. Update likes counts on posts/comments
CREATE OR REPLACE FUNCTION public.update_likes_count()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.post_id IS NOT NULL THEN
      UPDATE public.posts SET likes_count = likes_count + 1 WHERE id = NEW.post_id;
      -- Notification
      INSERT INTO public.notifications (user_id, actor_id, type, post_id)
      SELECT user_id, NEW.user_id, 'like'::notification_type, NEW.post_id
      FROM public.posts WHERE id = NEW.post_id AND user_id <> NEW.user_id;
    ELSIF NEW.comment_id IS NOT NULL THEN
      UPDATE public.comments SET likes_count = likes_count + 1 WHERE id = NEW.comment_id;
    END IF;
  ELSIF TG_OP = 'DELETE' THEN
    IF OLD.post_id IS NOT NULL THEN
      UPDATE public.posts SET likes_count = GREATEST(0, likes_count - 1) WHERE id = OLD.post_id;
    ELSIF OLD.comment_id IS NOT NULL THEN
      UPDATE public.comments SET likes_count = GREATEST(0, likes_count - 1) WHERE id = OLD.comment_id;
    END IF;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER on_like_added_removed
  AFTER INSERT OR DELETE ON public.likes
  FOR EACH ROW EXECUTE FUNCTION public.update_likes_count();

-- 7. Update comments counts on posts
CREATE OR REPLACE FUNCTION public.update_comments_count()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.posts SET comments_count = comments_count + 1 WHERE id = NEW.post_id;
    -- Notification
    IF NEW.parent_id IS NULL THEN
      INSERT INTO public.notifications (user_id, actor_id, type, post_id, comment_id)
      SELECT user_id, NEW.user_id, 'comment'::notification_type, NEW.post_id, NEW.id
      FROM public.posts WHERE id = NEW.post_id AND user_id <> NEW.user_id;
    ELSE
      INSERT INTO public.notifications (user_id, actor_id, type, post_id, comment_id)
      SELECT user_id, NEW.user_id, 'reply'::notification_type, NEW.post_id, NEW.id
      FROM public.comments WHERE id = NEW.parent_id AND user_id <> NEW.user_id;
    END IF;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.posts SET comments_count = GREATEST(0, comments_count - 1) WHERE id = OLD.post_id;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER on_comment_added_removed
  AFTER INSERT OR DELETE ON public.comments
  FOR EACH ROW EXECUTE FUNCTION public.update_comments_count();

-- 8. Repost counter and notification
CREATE OR REPLACE FUNCTION public.update_reposts_count()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.posts SET reposts_count = reposts_count + 1 WHERE id = NEW.post_id;
    INSERT INTO public.notifications (user_id, actor_id, type, post_id)
    SELECT user_id, NEW.user_id, 'repost'::notification_type, NEW.post_id
    FROM public.posts WHERE id = NEW.post_id AND user_id <> NEW.user_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.posts SET reposts_count = GREATEST(0, reposts_count - 1) WHERE id = OLD.post_id;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER on_repost_added_removed
  AFTER INSERT OR DELETE ON public.reposts
  FOR EACH ROW EXECUTE FUNCTION public.update_reposts_count();

-- 9. Saved posts counter
CREATE OR REPLACE FUNCTION public.update_saves_count()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.posts SET saves_count = saves_count + 1 WHERE id = NEW.post_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.posts SET saves_count = GREATEST(0, saves_count - 1) WHERE id = OLD.post_id;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER on_save_added_removed
  AFTER INSERT OR DELETE ON public.saved_posts
  FOR EACH ROW EXECUTE FUNCTION public.update_saves_count();

-- 10. Story views counter and auto story_count update
CREATE OR REPLACE FUNCTION public.update_story_views()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE public.stories SET views_count = views_count + 1 WHERE id = NEW.story_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER on_story_view_added
  AFTER INSERT ON public.story_views
  FOR EACH ROW EXECUTE FUNCTION public.update_story_views();

-- Increment story count
CREATE OR REPLACE FUNCTION public.update_story_counts()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.profiles SET stories_count = stories_count + 1 WHERE id = NEW.user_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.profiles SET stories_count = GREATEST(0, stories_count - 1) WHERE id = OLD.user_id;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER on_story_added_removed
  AFTER INSERT OR DELETE ON public.stories
  FOR EACH ROW EXECUTE FUNCTION public.update_story_counts();

-- 11. Hashtag counts update
CREATE OR REPLACE FUNCTION public.update_hashtag_counts()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.hashtags SET posts_count = posts_count + 1 WHERE id = NEW.hashtag_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.hashtags SET posts_count = GREATEST(0, posts_count - 1) WHERE id = OLD.hashtag_id;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER on_post_hashtag_added_removed
  AFTER INSERT OR DELETE ON public.post_hashtags
  FOR EACH ROW EXECUTE FUNCTION public.update_hashtag_counts();

-- Helper queries & functions

-- Check follow relation
CREATE OR REPLACE FUNCTION public.is_following(follower UUID, following UUID)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.followers 
    WHERE follower_id = follower AND following_id = following
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Search users with trigram
CREATE OR REPLACE FUNCTION public.search_users(query_text TEXT, limit_count INTEGER DEFAULT 20)
RETURNS TABLE (
  id UUID,
  username TEXT,
  display_name TEXT,
  avatar_url TEXT,
  bio TEXT,
  is_verified BOOLEAN,
  followers_count INTEGER
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    p.id, 
    p.username, 
    p.display_name, 
    p.avatar_url, 
    p.bio, 
    p.is_verified,
    p.followers_count
  FROM public.profiles p
  WHERE 
    p.is_banned = false AND
    (p.username ILIKE '%' || query_text || '%' OR p.display_name ILIKE '%' || query_text || '%')
  ORDER BY 
    similarity(p.username, query_text) DESC, 
    similarity(p.display_name, query_text) DESC, 
    p.followers_count DESC
  LIMIT limit_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Search posts with full text search
CREATE OR REPLACE FUNCTION public.search_posts(query_text TEXT, limit_count INTEGER DEFAULT 20)
RETURNS TABLE (
  id UUID,
  user_id UUID,
  type post_type,
  caption TEXT,
  location TEXT,
  likes_count INTEGER,
  comments_count INTEGER,
  created_at TIMESTAMPTZ
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    p.id, 
    p.user_id, 
    p.type, 
    p.caption, 
    p.location, 
    p.likes_count, 
    p.comments_count, 
    p.created_at
  FROM public.posts p
  WHERE 
    p.is_deleted = false AND
    to_tsvector('portuguese', COALESCE(p.caption, '')) @@ to_tsquery('portuguese', query_text)
  ORDER BY 
    ts_rank(to_tsvector('portuguese', COALESCE(p.caption, '')), to_tsquery('portuguese', query_text)) DESC,
    p.likes_count DESC, 
    p.created_at DESC
  LIMIT limit_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Get trending hashtags
CREATE OR REPLACE FUNCTION public.get_trending_hashtags(limit_count INTEGER DEFAULT 10)
RETURNS TABLE (
  id UUID,
  name TEXT,
  posts_count INTEGER,
  is_trending BOOLEAN
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    h.id, 
    h.name, 
    h.posts_count, 
    h.is_trending
  FROM public.hashtags h
  ORDER BY h.posts_count DESC, h.created_at DESC
  LIMIT limit_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Security Policies (RLS)

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.followers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.follow_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.story_views ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.story_reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hashtags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_hashtags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reposts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_logs ENABLE ROW LEVEL SECURITY;

-- Profiles Policies
CREATE POLICY "profiles_select_policy" ON public.profiles FOR SELECT
  USING (
    is_private = false 
    OR auth.uid() = id 
    OR public.is_following(auth.uid(), id)
    -- Allow admin/moderators to view all
    OR EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = auth.uid() AND (role = 'admin' OR role = 'moderator')
    )
  );

CREATE POLICY "profiles_insert_policy" ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

CREATE POLICY "profiles_update_policy" ON public.profiles FOR UPDATE
  USING (auth.uid() = id OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'));

-- Posts Policies
CREATE POLICY "posts_select_policy" ON public.posts FOR SELECT
  USING (
    is_deleted = false AND (
      EXISTS (
        SELECT 1 FROM public.profiles 
        WHERE id = posts.user_id AND is_private = false
      )
      OR user_id = auth.uid()
      OR public.is_following(auth.uid(), user_id)
      OR EXISTS (
        SELECT 1 FROM public.profiles 
        WHERE id = auth.uid() AND (role = 'admin' OR role = 'moderator')
      )
    )
  );

CREATE POLICY "posts_insert_policy" ON public.posts FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "posts_update_policy" ON public.posts FOR UPDATE
  USING (auth.uid() = user_id OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'));

-- Post Media Policies
CREATE POLICY "post_media_select_policy" ON public.post_media FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.posts 
      WHERE id = post_media.post_id
    )
  );

CREATE POLICY "post_media_insert_policy" ON public.post_media FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.posts 
      WHERE id = post_media.post_id AND user_id = auth.uid()
    )
  );

-- Comments Policies
CREATE POLICY "comments_select_policy" ON public.comments FOR SELECT
  USING (
    is_deleted = false AND EXISTS (
      SELECT 1 FROM public.posts 
      WHERE id = comments.post_id
    )
  );

CREATE POLICY "comments_insert_policy" ON public.comments FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "comments_update_policy" ON public.comments FOR UPDATE
  USING (auth.uid() = user_id OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'));

-- Likes Policies
CREATE POLICY "likes_select_policy" ON public.likes FOR SELECT
  USING (true);

CREATE POLICY "likes_insert_policy" ON public.likes FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "likes_delete_policy" ON public.likes FOR DELETE
  USING (auth.uid() = user_id);

-- Followers Policies
CREATE POLICY "followers_select_policy" ON public.followers FOR SELECT
  USING (true);

CREATE POLICY "followers_insert_policy" ON public.followers FOR INSERT
  WITH CHECK (auth.uid() = follower_id);

CREATE POLICY "followers_delete_policy" ON public.followers FOR DELETE
  USING (auth.uid() = follower_id OR auth.uid() = following_id);

-- Follow Requests Policies
CREATE POLICY "follow_requests_select_policy" ON public.follow_requests FOR SELECT
  USING (auth.uid() = requester_id OR auth.uid() = target_id);

CREATE POLICY "follow_requests_insert_policy" ON public.follow_requests FOR INSERT
  WITH CHECK (auth.uid() = requester_id);

CREATE POLICY "follow_requests_update_policy" ON public.follow_requests FOR UPDATE
  USING (auth.uid() = target_id OR auth.uid() = requester_id);

CREATE POLICY "follow_requests_delete_policy" ON public.follow_requests FOR DELETE
  USING (auth.uid() = target_id OR auth.uid() = requester_id);

-- Notifications Policies
CREATE POLICY "notifications_select_policy" ON public.notifications FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "notifications_update_policy" ON public.notifications FOR UPDATE
  USING (auth.uid() = user_id);

-- Stories Policies
CREATE POLICY "stories_select_policy" ON public.stories FOR SELECT
  USING (
    expires_at > now() AND (
      EXISTS (
        SELECT 1 FROM public.profiles 
        WHERE id = stories.user_id AND is_private = false
      )
      OR user_id = auth.uid()
      OR public.is_following(auth.uid(), user_id)
    )
  );

CREATE POLICY "stories_insert_policy" ON public.stories FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "stories_delete_policy" ON public.stories FOR DELETE
  USING (auth.uid() = user_id OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'));

-- Story Views Policies
CREATE POLICY "story_views_select_policy" ON public.story_views FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.stories 
      WHERE id = story_views.story_id AND user_id = auth.uid()
    )
  );

CREATE POLICY "story_views_insert_policy" ON public.story_views FOR INSERT
  WITH CHECK (auth.uid() = viewer_id);

-- Story Reactions Policies
CREATE POLICY "story_reactions_select_policy" ON public.story_reactions FOR SELECT
  USING (true);

CREATE POLICY "story_reactions_insert_policy" ON public.story_reactions FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Hashtags & Relations
CREATE POLICY "hashtags_select_policy" ON public.hashtags FOR SELECT
  USING (true);

CREATE POLICY "hashtags_insert_policy" ON public.hashtags FOR INSERT
  WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "post_hashtags_select_policy" ON public.post_hashtags FOR SELECT
  USING (true);

CREATE POLICY "post_hashtags_insert_policy" ON public.post_hashtags FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.posts 
      WHERE id = post_hashtags.post_id AND user_id = auth.uid()
    )
  );

-- Saved Posts Policies
CREATE POLICY "saved_posts_all_policy" ON public.saved_posts FOR ALL
  USING (auth.uid() = user_id);

-- Reposts Policies
CREATE POLICY "reposts_select_policy" ON public.reposts FOR SELECT
  USING (true);

CREATE POLICY "reposts_insert_policy" ON public.reposts FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "reposts_delete_policy" ON public.reposts FOR DELETE
  USING (auth.uid() = user_id);

-- Reports Policies
CREATE POLICY "reports_select_policy" ON public.reports FOR SELECT
  USING (
    auth.uid() = reporter_id OR
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = auth.uid() AND (role = 'admin' OR role = 'moderator')
    )
  );

CREATE POLICY "reports_insert_policy" ON public.reports FOR INSERT
  WITH CHECK (auth.uid() = reporter_id);

CREATE POLICY "reports_update_policy" ON public.reports FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = auth.uid() AND (role = 'admin' OR role = 'moderator')
    )
  );

-- Bans Policies
CREATE POLICY "bans_select_policy" ON public.bans FOR SELECT
  USING (
    auth.uid() = user_id OR
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = auth.uid() AND (role = 'admin' OR role = 'moderator')
    )
  );

-- Badges & Relations Policies
CREATE POLICY "badges_select_policy" ON public.badges FOR SELECT
  USING (true);

CREATE POLICY "user_badges_select_policy" ON public.user_badges FOR SELECT
  USING (true);

-- Admin Logs Policies
CREATE POLICY "admin_logs_select_policy" ON public.admin_logs FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- Storage buckets setup (run by admin client)
-- To execute this completely, we define storage setup SQL
-- Storage RLS is handled inside Supabase's storage schema, but we can write the setup commands here:
-- Note: Insert commands below will only run if storage schema is fully loaded.
DO $$
BEGIN
  INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  VALUES 
    ('avatars', 'avatars', true, 5242880, ARRAY['image/jpeg','image/png','image/webp','image/gif']),
    ('covers', 'covers', true, 10485760, ARRAY['image/jpeg','image/png','image/webp']),
    ('posts', 'posts', true, 52428800, ARRAY['image/jpeg','image/png','image/webp','image/gif']),
    ('stories', 'stories', true, 52428800, ARRAY['image/jpeg','image/png','image/webp','video/mp4','video/webm']),
    ('videos', 'videos', true, 524288000, ARRAY['video/mp4','video/webm','video/quicktime'])
  ON CONFLICT (id) DO NOTHING;
EXCEPTION
  WHEN OTHERS THEN 
    -- Ignore storage schema not loaded warnings
    NULL;
END $$;

-- Storage Security Policies Setup (handled as SQL policies on storage.objects)
-- Avatars
CREATE POLICY "avatars_public_read" ON storage.objects FOR SELECT USING (bucket_id = 'avatars');
CREATE POLICY "avatars_auth_insert" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'avatars' AND auth.role() = 'authenticated');
CREATE POLICY "avatars_auth_update" ON storage.objects FOR UPDATE USING (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "avatars_auth_delete" ON storage.objects FOR DELETE USING (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Covers
CREATE POLICY "covers_public_read" ON storage.objects FOR SELECT USING (bucket_id = 'covers');
CREATE POLICY "covers_auth_insert" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'covers' AND auth.role() = 'authenticated');
CREATE POLICY "covers_auth_update" ON storage.objects FOR UPDATE USING (bucket_id = 'covers' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "covers_auth_delete" ON storage.objects FOR DELETE USING (bucket_id = 'covers' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Posts
CREATE POLICY "posts_public_read" ON storage.objects FOR SELECT USING (bucket_id = 'posts');
CREATE POLICY "posts_auth_insert" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'posts' AND auth.role() = 'authenticated');
CREATE POLICY "posts_auth_delete" ON storage.objects FOR DELETE USING (bucket_id = 'posts' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Stories
CREATE POLICY "stories_public_read" ON storage.objects FOR SELECT USING (bucket_id = 'stories');
CREATE POLICY "stories_auth_insert" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'stories' AND auth.role() = 'authenticated');
CREATE POLICY "stories_auth_delete" ON storage.objects FOR DELETE USING (bucket_id = 'stories' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Videos
CREATE POLICY "videos_public_read" ON storage.objects FOR SELECT USING (bucket_id = 'videos');
CREATE POLICY "videos_auth_insert" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'videos' AND auth.role() = 'authenticated');
CREATE POLICY "videos_auth_delete" ON storage.objects FOR DELETE USING (bucket_id = 'videos' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Seed initial data
INSERT INTO public.badges (id, name, icon, color, description) VALUES
  ('a1e2f3d4-b5c6-7a8b-9c0d-1e2f3a4b5c6d', 'Verificado', '✓', '#1d9bf0', 'Conta verificada pela equipa SocialApp'),
  ('b2f3a4b5-c6d7-8e9f-0a1b-2c3d4e5f6a7b', 'Fundador', '🌟', '#ffd700', 'Membro fundador da plataforma'),
  ('c3d4e5f6-a7b8-9c0d-1e2f-3a4b5c6d7e8f', 'Criador', '🎨', '#a855f7', 'Criador de conteúdo destacado'),
  ('d4e5f6a7-b8c9-0d1e-2f3a-4b5c6d7e8f9a', 'Moderador', '🛡️', '#22c55e', 'Membro da equipa de moderação')
ON CONFLICT (id) DO NOTHING;
