import React from 'react'

export function PostSkeleton() {
  return (
    <div className="w-full bg-card border border-border rounded-2xl overflow-hidden shadow-sm animate-pulse p-4 space-y-4">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-accent rounded-full" />
        <div className="flex-1 space-y-2">
          <div className="h-4 bg-accent rounded-md w-1/3" />
          <div className="h-3 bg-accent rounded-md w-1/4" />
        </div>
      </div>

      {/* Image Area */}
      <div className="w-full aspect-square bg-accent rounded-xl" />

      {/* Actions */}
      <div className="flex items-center justify-between">
        <div className="flex gap-4">
          <div className="w-6 h-6 bg-accent rounded-md" />
          <div className="w-6 h-6 bg-accent rounded-md" />
          <div className="w-6 h-6 bg-accent rounded-md" />
        </div>
        <div className="w-6 h-6 bg-accent rounded-md" />
      </div>

      {/* Caption lines */}
      <div className="space-y-2 pt-2">
        <div className="h-3.5 bg-accent rounded-md w-5/6" />
        <div className="h-3.5 bg-accent rounded-md w-4/6" />
      </div>
    </div>
  )
}
