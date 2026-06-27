import React, { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { PostCard } from '@/components/feed/PostCard'
import { Post } from '@/types/database'
import { Bookmark, Loader2 } from 'lucide-react'

export const dynamic = 'force-dynamic'

export default async function SavedPage() {
  const supabase = await createClient()

  // Authenticate user
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    redirect('/login')
  }

  // Fetch saved posts: saved_posts -> posts
  const { data: savedData, error } = await supabase
    .from('saved_posts')
    .select(`
      post_id,
      post:posts(
        *,
        profile:profiles(*)
      )
    `)
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })

  const posts = (savedData || [])
    .map((s: any) => s.post)
    .filter(p => p && !p.is_deleted) as Post[]

  return (
    <div className="max-w-2xl mx-auto px-4 py-6 space-y-6">
      {/* Page Header */}
      <div className="bg-card border border-border rounded-2xl p-6 flex items-center gap-4 shadow-sm">
        <div className="w-12 h-12 bg-primary/10 text-primary rounded-xl flex items-center justify-center">
          <Bookmark className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-foreground">Guardados</h1>
          <p className="text-sm text-muted-foreground">
            Apenas tu podes ver o que guardaste.
          </p>
        </div>
      </div>

      {/* Saved Posts List */}
      <div className="space-y-6">
        {posts.length === 0 ? (
          <div className="text-center py-12 bg-card border border-border rounded-2xl p-6 text-muted-foreground">
            <p className="font-semibold text-sm mb-1">Nenhuma publicação guardada</p>
            <p className="text-xs">As publicações que guardares aparecerão aqui.</p>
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
