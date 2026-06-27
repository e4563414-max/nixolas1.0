import React, { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { PostCard } from '@/components/feed/PostCard'
import { Hash, Loader2 } from 'lucide-react'
import { Post } from '@/types/database'

interface HashtagPageProps {
  params: Promise<{ tag: string }>
}

export const dynamic = 'force-dynamic'

export default async function HashtagPage({ params }: HashtagPageProps) {
  const { tag } = await params
  const supabase = await createClient()

  // Authenticate user
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    redirect('/login')
  }

  const cleanTagName = tag.toLowerCase()

  // Fetch hashtag details
  const { data: hashtagData } = await supabase
    .from('hashtags')
    .select('*')
    .eq('name', cleanTagName)
    .maybeSingle()

  // Fetch posts containing this hashtag
  // Join: posts -> post_hashtags -> hashtags
  const { data: postsData, error: postsError } = await supabase
    .from('post_hashtags')
    .select(`
      post_id,
      post:posts(
        *,
        profile:profiles(*)
      )
    `)
    .eq('hashtag_id', hashtagData?.id || '00000000-0000-0000-0000-000000000000')

  const posts = (postsData || [])
    .map((ph: any) => ph.post)
    .filter((post: any) => post && !post.is_deleted) as Post[]

  return (
    <div className="max-w-2xl mx-auto px-4 py-6 space-y-6">
      {/* Hashtag Header Info */}
      <div className="bg-card border border-border rounded-2xl p-6 flex items-center gap-4 shadow-sm">
        <div className="w-16 h-16 bg-primary/10 text-primary rounded-2xl flex items-center justify-center font-black text-3xl">
          #
        </div>
        <div>
          <h1 className="text-2xl font-black text-foreground">#{tag}</h1>
          <p className="text-sm text-muted-foreground">
            {hashtagData?.posts_count || 0} publicações • {hashtagData?.is_trending ? 'Tendência 🔥' : 'Tópico'}
          </p>
        </div>
      </div>

      {/* Posts Grid/List */}
      <div className="space-y-6">
        {posts.length === 0 ? (
          <div className="text-center py-12 bg-card border border-border rounded-2xl">
            <p className="font-semibold text-sm">Sem publicações com esta hashtag</p>
            <p className="text-xs text-muted-foreground">Sê o primeiro a publicar usando #{tag}!</p>
          </div>
        ) : (
          posts.map((post) => (
            <PostCard key={post.id} post={post} currentUserId={user.id} />
          ))
        )}
      </div>
    </div>
  )
}
