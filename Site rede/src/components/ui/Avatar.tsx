'use client'

import React from 'react'
import Image from 'next/image'
import { getStorageUrl, getInitials } from '@/lib/utils'

interface AvatarProps {
  src?: string | null
  alt: string
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl'
  hasStory?: boolean
  isOnline?: boolean
  className?: string
  onClick?: () => void
}

export function Avatar({
  src,
  alt,
  size = 'md',
  hasStory = false,
  isOnline = false,
  className = '',
  onClick,
}: AvatarProps) {
  // Size calculations
  const sizes = {
    xs: { container: 'w-6 h-6', font: 'text-[10px]' },
    sm: { container: 'w-8 h-8', font: 'text-xs' },
    md: { container: 'w-10 h-10', font: 'text-sm' },
    lg: { container: 'w-12 h-12', font: 'text-base font-semibold' },
    xl: { container: 'w-16 h-16', font: 'text-lg font-bold' },
    '2xl': { container: 'w-24 h-24', font: 'text-2xl font-bold' },
  }

  const currentSize = sizes[size]
  
  // Format avatar URL if it is in Supabase storage
  const imageUrl = src ? getStorageUrl('avatars', src) : null

  // Generate background color based on username hash
  const getBackgroundColor = (name: string) => {
    let hash = 0
    for (let i = 0; i < name.length; i++) {
      hash = name.charCodeAt(i) + ((hash << 5) - hash)
    }
    const colors = [
      'bg-red-500 text-white',
      'bg-blue-500 text-white',
      'bg-green-500 text-white',
      'bg-yellow-500 text-white',
      'bg-purple-500 text-white',
      'bg-pink-500 text-white',
      'bg-indigo-500 text-white',
      'bg-teal-500 text-white',
    ]
    return colors[Math.abs(hash) % colors.length]
  }

  const initials = getInitials(alt || 'U')
  const bgClass = getBackgroundColor(alt || 'U')

  const content = (
    <div
      onClick={onClick}
      className={`relative rounded-full flex items-center justify-center overflow-hidden shrink-0 select-none ${
        onClick ? 'cursor-pointer' : ''
      } ${currentSize.container} ${className}`}
    >
      {imageUrl ? (
        <Image
          src={imageUrl}
          alt={alt}
          fill
          sizes="(max-width: 768px) 100vw, 96px"
          priority={size === 'xl' || size === '2xl'}
          className="object-cover rounded-full"
          unoptimized={imageUrl.endsWith('.gif')}
        />
      ) : (
        <div className={`w-full h-full flex items-center justify-center rounded-full ${bgClass} ${currentSize.font}`}>
          {initials}
        </div>
      )}
    </div>
  )

  // Render outer story ring or online dot
  return (
    <div className="relative inline-block shrink-0">
      {hasStory ? (
        <div className="story-ring">
          <div className="story-ring-inner">{content}</div>
        </div>
      ) : (
        content
      )}

      {isOnline && (
        <span className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-background rounded-full animate-pulse" />
      )}
    </div>
  )
}
