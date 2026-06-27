'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Home, Compass, PlusSquare, Bell, User } from 'lucide-react'
import { Profile } from '@/types/database'
import { Avatar } from '@/components/ui/Avatar'
import { CreatePostModal } from '@/components/feed/CreatePostModal'

interface BottomNavProps {
  profile: Profile
}

export default function BottomNav({ profile }: BottomNavProps) {
  const pathname = usePathname()
  const [isCreateOpen, setIsCreateOpen] = useState(false)

  const navItems = [
    { label: 'Feed', href: '/feed', icon: Home },
    { label: 'Explorar', href: '/explore', icon: Compass },
    { label: 'Criar', href: '#', icon: PlusSquare, onClick: () => setIsCreateOpen(true) },
    { label: 'Notificações', href: '/notifications', icon: Bell },
    { label: 'Perfil', href: `/profile/${profile.username}`, icon: User, isProfile: true },
  ]

  return (
    <>
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-background/80 backdrop-blur-md border-t border-border flex items-center justify-around py-2 safe-bottom-nav">
        {navItems.map((item) => {
          const isActive = pathname === item.href
          const Icon = item.icon

          if (item.isProfile) {
            return (
              <Link
                key={item.href}
                href={item.href}
                className="flex flex-col items-center justify-center w-12 h-12 rounded-xl transition-all duration-200 active:scale-90"
              >
                <Avatar
                  src={profile.avatar_url}
                  alt={profile.display_name}
                  size="xs"
                  className={isActive ? 'ring-2 ring-primary ring-offset-2 ring-offset-background' : ''}
                />
              </Link>
            )
          }

          if (item.onClick) {
            return (
              <button
                key={item.label}
                onClick={item.onClick}
                className="flex flex-col items-center justify-center w-12 h-12 text-muted-foreground hover:text-foreground active:scale-90"
              >
                <Icon className="w-6 h-6 stroke-[2]" />
              </button>
            )
          }

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center w-12 h-12 active:scale-90 ${
                isActive ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Icon className="w-6 h-6 stroke-[2]" />
            </Link>
          )
        })}
      </nav>

      {/* Create Post Modal */}
      {isCreateOpen && (
        <CreatePostModal isOpen={isCreateOpen} onClose={() => setIsCreateOpen(false)} />
      )}
    </>
  )
}
