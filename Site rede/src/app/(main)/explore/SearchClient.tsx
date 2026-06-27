'use client'

import React, { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Profile, Post, Hashtag } from '@/types/database'
import { Avatar } from '@/components/ui/Avatar'
import { PostCard } from '@/components/feed/PostCard'
import { PostSkeleton } from '@/components/feed/PostSkeleton'
import { Search, User, Hash, MessageSquare, Loader2 } from 'lucide-react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'

interface SearchClientProps {
  currentUserId: string
}

type TabType = 'all' | 'people' | 'hashtags' | 'posts'

export default function SearchClient({ currentUserId }: SearchClientProps) {
  const supabase = createClient()
  const searchParams = useSearchParams()
  
  const [query, setQuery] = useState(searchParams.get('q') || '')
  const [activeTab, setActiveTab] = useState<TabType>('all')
  const [loading, setLoading] = useState(false)
  
  // Results states
  const [people, setPeople] = useState<Profile[]>([])
  const [hashtags, setHashtags] = useState<Hashtag[]>([])
  const [posts, setPosts] = useState<Post[]>([])

  // Fetch results based on query & tab
  const performSearch = async (searchTerm: string) => {
    if (!searchTerm.trim()) {
      setPeople([])
      setHashtags([])
      setPosts([])
      return
    }

    setLoading(true)
    const cleanTerm = searchTerm.trim()

    try {
      // 1. Search People (Trigram similarity/ilike)
      if (activeTab === 'all' || activeTab === 'people') {
        const { data: peopleData } = await supabase
          .from('profiles')
          .select('*')
          .or(`username.ilike.%${cleanTerm}%,display_name.ilike.%${cleanTerm}%`)
          .eq('is_banned', false)
          .limit(10)
        
        setPeople((peopleData || []) as Profile[])
      }

      // 2. Search Hashtags (LOWER matching / ilike)
      if (activeTab === 'all' || activeTab === 'hashtags') {
        const { data: hashtagData } = await supabase
          .from('hashtags')
          .select('*')
          .ilike('name', `%${cleanTerm.replace('#', '')}%`)
          .limit(10)

        setHashtags((hashtagData || []) as Hashtag[])
      }

      // 3. Search Posts (Caption match / Full-text query)
      if (activeTab === 'all' || activeTab === 'posts') {
        const { data: postsData } = await supabase
          .from('posts')
          .select(`
            *,
            profile:profiles(*)
          `)
          .eq('is_deleted', false)
          .ilike('caption', `%${cleanTerm}%`)
          .limit(10)

        setPosts((postsData || []) as Post[])
      }
    } catch (err) {
      console.error('Erro na pesquisa:', err)
    } finally {
      setLoading(false)
    }
  }

  // Run search when query or activeTab changes (with debounce)
  useEffect(() => {
    const timer = setTimeout(() => {
      performSearch(query)
    }, 500)

    return () => clearTimeout(timer)
  }, [query, activeTab])

  // Sync with URL query parameter
  useEffect(() => {
    const q = searchParams.get('q')
    if (q) setQuery(q)
  }, [searchParams])

  const tabs = [
    { id: 'all', label: 'Tudo' },
    { id: 'people', label: 'Pessoas', icon: User },
    { id: 'hashtags', label: 'Hashtags', icon: Hash },
    { id: 'posts', label: 'Publicações', icon: MessageSquare }
  ]

  return (
    <div className="space-y-6">
      {/* Search Input */}
      <div className="relative">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Pesquisar pessoas, #hashtags ou palavras-chave..."
          className="w-full pl-12 pr-4 py-3 rounded-2xl border border-border bg-card text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all duration-200"
        />
        <Search className="w-5 h-5 text-muted-foreground absolute left-4 top-1/2 -translate-y-1/2" />
        {loading && (
          <Loader2 className="w-5 h-5 animate-spin text-primary absolute right-4 top-1/2 -translate-y-1/2" />
        )}
      </div>

      {/* Tabs */}
      <div className="flex border-b border-border">
        {tabs.map((tab) => {
          const Icon = tab.icon
          const isActive = activeTab === tab.id

          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as TabType)}
              className={`flex-1 pb-3 text-sm font-semibold border-b-2 flex items-center justify-center gap-1.5 transition-colors ${
                isActive
                  ? 'border-primary text-foreground'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              {Icon && <Icon className="w-4 h-4" />}
              <span>{tab.label}</span>
            </button>
          )
        })}
      </div>

      {/* Results panel */}
      <div className="space-y-6">
        {loading && (
          <div className="space-y-4">
            <PostSkeleton />
          </div>
        )}

        {!loading && !query.trim() && (
          <div className="text-center py-12 text-muted-foreground">
            <p className="font-semibold text-sm">Explora a comunidade</p>
            <p className="text-xs">Escreve algo acima para iniciares a tua pesquisa.</p>
          </div>
        )}

        {!loading && query.trim() && (
          <>
            {/* ── PEOPLE RESULTS ── */}
            {(activeTab === 'all' || activeTab === 'people') && people.length > 0 && (
              <div className="bg-card border border-border rounded-2xl p-4 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground px-2">Pessoas</h3>
                <div className="divide-y divide-border/40">
                  {people.map((person) => (
                    <Link
                      key={person.id}
                      href={`/profile/${person.username}`}
                      className="flex items-center gap-3 py-2 px-2 hover:bg-accent/40 rounded-xl transition-colors"
                    >
                      <Avatar src={person.avatar_url} alt={person.display_name} size="md" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1">
                          <span className="font-bold text-sm text-foreground truncate">{person.display_name}</span>
                          {person.is_verified && <span className="badge-verified">✓</span>}
                        </div>
                        <p className="text-xs text-muted-foreground">@{person.username}</p>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* ── HASHTAGS RESULTS ── */}
            {(activeTab === 'all' || activeTab === 'hashtags') && hashtags.length > 0 && (
              <div className="bg-card border border-border rounded-2xl p-4 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground px-2">Hashtags</h3>
                <div className="divide-y divide-border/40">
                  {hashtags.map((tag) => (
                    <Link
                      key={tag.id}
                      href={`/hashtag/${tag.name}`}
                      className="flex items-center gap-3 py-2.5 px-2 hover:bg-accent/40 rounded-xl transition-colors"
                    >
                      <div className="w-10 h-10 bg-primary/10 text-primary rounded-xl flex items-center justify-center font-bold">
                        #
                      </div>
                      <div className="flex-1">
                        <span className="font-bold text-sm text-foreground">#{tag.name}</span>
                        <p className="text-xs text-muted-foreground">{tag.posts_count} publicações</p>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* ── POSTS RESULTS ── */}
            {(activeTab === 'all' || activeTab === 'posts') && posts.length > 0 && (
              <div className="space-y-4">
                {activeTab === 'all' && (
                  <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground px-2">Publicações</h3>
                )}
                {posts.map((post) => (
                  <PostCard key={post.id} post={post} currentUserId={currentUserId} />
                ))}
              </div>
            )}

            {/* ── EMPTY STATE ── */}
            {people.length === 0 && hashtags.length === 0 && posts.length === 0 && (
              <div className="text-center py-12 bg-card border border-border rounded-2xl">
                <p className="font-semibold text-sm">Sem resultados encontrados</p>
                <p className="text-xs text-muted-foreground">Não encontrámos correspondências para &quot;{query}&quot;.</p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
