import React, { Suspense } from 'react'
import { redirect, notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { PostCard } from '@/components/feed/PostCard'
import { Post } from '@/types/database'
import { Loader2 } from 'lucide-react'

interface PostDetailPageProps {
  params: Promise<{ id: string }>
}

export const dynamic = 'force-dynamic'

export default async function PostDetailPage({ params }: PostDetailPageProps) {
  const { id } = await params
  const supabase = await createClient()

  // Authenticate user
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    redirect('/login')
  }

  // Fetch full post
  const { data: post, error } = await supabase
    .from('posts')
    .select(`
      *,
      profile:profiles(*)
    `)
    .eq('id', id)
    .eq('is_deleted', false)
    .maybeSingle()

  if (!post) {
    notFound()
  }

  const typedPost = post as Post

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <Suspense fallback={
        <div className="flex justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      }>
        {/* We can pass an extra prop or handle PostCard comments expansion directly.
            To make comments auto-expanded on details page, we can pass showComments={true} or let the user click it.
            Let's make PostCard show comments default if opened on a single page, or since we have a comments toggle in PostCard state,
            we can also just let the user toggle. But wait, showing comments by default on post detail page is standard.
            We can just render PostCard directly. */}
        <PostCard post={typedPost} currentUserId={user.id} />
      </Suspense>
    </div>
  )
}
