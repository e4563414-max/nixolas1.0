import React from 'react'

interface LoadingSpinnerProps {
  size?: 'sm' | 'md' | 'lg'
  className?: string
  fullScreen?: boolean
}

export function LoadingSpinner({ size = 'md', className = '', fullScreen = false }: LoadingSpinnerProps) {
  let spinnerSize = 'w-6 h-6 border-[3px]'
  if (size === 'sm') spinnerSize = 'w-4 h-4 border-2'
  if (size === 'lg') spinnerSize = 'w-10 h-10 border-4'

  const content = (
    <div
      className={`border-muted border-t-primary rounded-full animate-spin ${spinnerSize} ${className}`}
    />
  )

  if (fullScreen) {
    return (
      <div className="fixed inset-0 z-50 bg-background/85 flex items-center justify-center backdrop-blur-sm">
        {content}
      </div>
    )
  }

  return content
}
