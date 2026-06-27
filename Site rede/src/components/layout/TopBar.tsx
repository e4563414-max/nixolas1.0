'use client'

import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Search, Bell, Moon, Sun, Shield } from 'lucide-react'
import { Profile } from '@/types/database'
import { APP_CONFIG } from '@/config/app'
import { createClient } from '@/lib/supabase/client'
import { useTheme } from 'next-themes'

interface TopBarProps {
  profile: Profile
}

export default function TopBar({ profile }: TopBarProps) {
  const router = useRouter()
  const supabase = createClient()
  const { theme, setTheme, resolvedTheme } = useTheme()
  
  const [searchQuery, setSearchQuery] = useState('')
  const [unreadCount, setUnreadCount] = useState(0)

  // Fetch unread notifications count
  useEffect(() => {
    const fetchUnreadCount = async () => {
      const { count } = await supabase
        .from('notifications')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', profile.id)
        .eq('is_read', false)
      
      setUnreadCount(count || 0)
    }

    fetchUnreadCount()

    // Realtime subscription for notifications
    const channel = supabase
      .channel('topbar_notifications')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${profile.id}`,
        },
        () => {
          setUnreadCount((prev) => prev + 1)
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [profile.id, supabase])

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    if (searchQuery.trim()) {
      router.push(`/explore?q=${encodeURIComponent(searchQuery.trim())}`)
    }
  }

  return (
    <header className="sticky top-0 z-30 w-full h-16 border-b border-border bg-background/85 backdrop-blur-md px-4 flex items-center justify-between">
      {/* Left side: Logo on mobile only */}
      <div className="flex items-center gap-4">
        <Link href="/feed" className="lg:hidden flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-brand-gradient flex items-center justify-center shadow-brand/35 shadow-sm">
            <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 14.5v-9l6 4.5-6 4.5z"/>
            </svg>
          </div>
          <span className="text-xl font-black text-gradient tracking-tight">
            {APP_CONFIG.name}
          </span>
        </Link>
      </div>

      {/* Middle: Search input (hidden on small mobile, visible on tablet/desktop) */}
      <form onSubmit={handleSearch} className="hidden sm:flex items-center relative max-w-sm w-full mx-4">
        <input
          type="text"
          placeholder="Pesquisar utilizadores, hashtags ou posts..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full pl-10 pr-4 py-1.5 rounded-xl border border-border bg-accent/40 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary text-sm transition-all duration-200"
        />
        <Search className="w-4 h-4 text-muted-foreground absolute left-3" />
      </form>

      {/* Right: Actions */}
      <div className="flex items-center gap-3">
        {/* Search icon on mobile only */}
        <Link
          href="/explore"
          className="sm:hidden p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
        >
          <Search className="w-5 h-5" />
        </Link>

        {/* Admin Shield icon if admin */}
        {profile.is_admin && (
          <Link
            href="/admin"
            className="p-2 rounded-xl text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
            title="Painel de Administrador"
          >
            <Shield className="w-5 h-5" />
          </Link>
        )}

        {/* Theme Toggle */}
        <button
          onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
          className="p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
          title="Alternar Tema"
        >
          {resolvedTheme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
        </button>

        {/* Notifications Icon */}
        <Link
          href="/notifications"
          className="p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-accent relative transition-colors"
        >
          <Bell className="w-5 h-5" />
          {unreadCount > 0 && (
            <span className="absolute top-1.5 right-1.5 w-4 h-4 bg-red-500 text-[10px] font-bold text-white rounded-full flex items-center justify-center border-2 border-background">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </Link>
      </div>
    </header>
  )
}
