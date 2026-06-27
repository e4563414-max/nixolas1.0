import React from 'react'
import { Loader2 } from 'lucide-react'

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline'
  size?: 'sm' | 'md' | 'lg'
  loading?: boolean
  icon?: React.ReactNode
  iconPosition?: 'left' | 'right'
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      children,
      variant = 'primary',
      size = 'md',
      loading = false,
      icon,
      iconPosition = 'left',
      className = '',
      disabled,
      ...props
    },
    ref
  ) => {
    // Base classes
    let classes = 'inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-all duration-200 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100 '

    // Size styles
    if (size === 'sm') {
      classes += 'px-4 py-2 text-xs '
    } else if (size === 'lg') {
      classes += 'px-8 py-4 text-base '
    } else {
      classes += 'px-6 py-3 text-sm '
    }

    // Variant styles
    if (variant === 'primary') {
      classes += 'text-white bg-brand-gradient hover:opacity-90 shadow-brand/20 shadow-md '
    } else if (variant === 'secondary') {
      classes += 'bg-accent text-foreground hover:bg-accent/80 '
    } else if (variant === 'outline') {
      classes += 'border border-border hover:bg-accent text-foreground '
    } else if (variant === 'danger') {
      classes += 'bg-red-600 text-white hover:bg-red-500 '
    } else if (variant === 'ghost') {
      classes += 'hover:bg-accent text-muted-foreground hover:text-foreground active:scale-95 '
    }

    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={`${classes} ${className}`}
        {...props}
      >
        {loading && <Loader2 className="w-4 h-4 animate-spin" />}
        {!loading && icon && iconPosition === 'left' && icon}
        {children}
        {!loading && icon && iconPosition === 'right' && icon}
      </button>
    )
  }
)

Button.displayName = 'Button'
