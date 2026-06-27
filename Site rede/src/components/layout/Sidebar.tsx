'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  Home,
  Compass,
  Bell,
  PlusSquare,
  Bookmark,
  User,
  Shield,
  LogOut,
  Zap,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { Profile } from '@/types/database'
import { Avatar } from '@/components/ui/Avatar'
import { ThemeToggle } from '@/components/ui/ThemeToggle'
import { CreatePostModal } from '@/components/feed/CreatePostModal'

interface SidebarProps {
  profile: Profile
  unreadCount?: number
}

interface NavItem {
  label: string
  href: string
  icon: React.ReactNode
  badge?: number
  adminOnly?: boolean
  action?: () => void
}

export default function Sidebar({ profile, unreadCount = 0 }: SidebarProps) {
  const pathname = usePathname()
  const router = useRouter()
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [showCreatePost, setShowCreatePost] = useState(false)

  const navItems: NavItem[] = [
    {
      label: 'Início',
      href: '/feed',
      icon: <Home className="w-5 h-5" />,
    },
    {
      label: 'Explorar',
      href: '/explore',
      icon: <Compass className="w-5 h-5" />,
    },
    {
      label: 'Notificações',
      href: '/notifications',
      icon: <Bell className="w-5 h-5" />,
      badge: unreadCount,
    },
    {
      label: 'Publicar',
      href: '#',
      icon: <PlusSquare className="w-5 h-5" />,
      action: () => setShowCreatePost(true),
    },
    {
      label: 'Guardados',
      href: '/saved',
      icon: <Bookmark className="w-5 h-5" />,
    },
    {
      label: 'Meu Perfil',
      href: `/profile/${profile.username}`,
      icon: <User className="w-5 h-5" />,
    },
    {
      label: 'Administração',
      href: '/admin',
      icon: <Shield className="w-5 h-5" />,
      adminOnly: true,
    },
  ]

  const handleLogout = async () => {
    setIsLoggingOut(true)
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  const isActive = (href: string) => {
    if (href === '#') return false
    if (href === '/feed') return pathname === '/feed' || pathname === '/'
    return pathname.startsWith(href)
  }

  return (
    <>
      <aside className="hidden lg:flex flex-col fixed left-0 top-0 h-full w-[240px] bg-background border-r border-border z-30">
        {/* ── Brand ────────────────────────────────────────────────────────────── */}
        <div className="px-6 py-5 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-brand-gradient flex items-center justify-center shadow-brand">
            <Zap className="w-4 h-4 text-white" />
          </div>
          <span className="text-xl font-black bg-brand-gradient bg-clip-text text-transparent">
            SocialApp
          </span>
        </div>

        {/* ── Navigation ────────────────────────────────────────────────────────── */}
        <nav className="flex-1 px-3 py-2 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            if (item.adminOnly && !profile.is_admin) return null

            const active = isActive(item.href)
            const commonClasses = `
              group flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium
              transition-all duration-150 cursor-pointer w-full text-left
              ${
                active
                  ? 'bg-brand-gradient text-white shadow-brand'
                  : 'text-muted-foreground hover:bg-accent hover:text-foreground'
              }
            `

            if (item.action) {
              return (
                <button
                  key={item.label}
                  onClick={item.action}
                  className={commonClasses}
                >
                  <span
                    className={`flex-shrink-0 ${
                      active ? 'text-white' : 'text-muted-foreground group-hover:text-foreground'
                    }`}
                  >
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </button>
              )
            }

            return (
              <Link key={item.label} href={item.href} className={commonClasses}>
                <span
                  className={`flex-shrink-0 ${
                    active ? 'text-white' : 'text-muted-foreground group-hover:text-foreground'
                  }`}
                >
                  {item.icon}
                </span>
                <span className="flex-1">{item.label}</span>
                {/* Unread badge */}
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
              </Link>
            )
          })}
        </nav>

        {/* ── Bottom section ───────────────────────────────────────────────────── */}
        <div className="px-3 py-4 border-t border-border space-y-2">
          {/* Theme toggle */}
          <div className="flex items-center justify-between px-3 py-1">
            <span className="text-xs text-muted-foreground font-medium">Tema</span>
            <ThemeToggle />
          </div>

          {/* User mini card */}
          <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-accent transition-colors">
            <Avatar
              src={profile.avatar_url}
              alt={profile.display_name}
              size="sm"
              isOnline={profile.is_online}
            />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-foreground truncate">
                {profile.display_name}
              </p>
              <p className="text-xs text-muted-foreground truncate">@{profile.username}</p>
            </div>
            <button
              onClick={handleLogout}
              disabled={isLoggingOut}
              className="p-1.5 rounded-lg text-muted-foreground hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors disabled:opacity-50"
              title="Sair"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Create Post Modal */}
      {showCreatePost && (
        <CreatePostModal isOpen={showCreatePost} onClose={() => setShowCreatePost(false)} />
      )}
    </>
  )
}
