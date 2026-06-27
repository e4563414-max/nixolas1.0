import { APP_CONFIG } from '@/config/app'

// ─────────────────────────────────────────────────────────────────────────────
// cn — classnames merger (no external dependency)
// ─────────────────────────────────────────────────────────────────────────────
export function cn(...classes: (string | undefined | null | false | 0)[]): string {
  return classes.filter(Boolean).join(' ')
}

// ─────────────────────────────────────────────────────────────────────────────
// formatDate — relative date in Portuguese
// ─────────────────────────────────────────────────────────────────────────────
export function formatDate(date: string | Date): string {
  const d = typeof date === 'string' ? new Date(date) : date
  const now = new Date()
  const diffMs = now.getTime() - d.getTime()
  const diffSeconds = Math.floor(diffMs / 1000)
  const diffMinutes = Math.floor(diffSeconds / 60)
  const diffHours = Math.floor(diffMinutes / 60)
  const diffDays = Math.floor(diffHours / 24)
  const diffWeeks = Math.floor(diffDays / 7)
  const diffMonths = Math.floor(diffDays / 30)
  const diffYears = Math.floor(diffDays / 365)

  if (diffSeconds < 5) return 'agora mesmo'
  if (diffSeconds < 60) return `há ${diffSeconds}s`
  if (diffMinutes === 1) return 'há 1 minuto'
  if (diffMinutes < 60) return `há ${diffMinutes} minutos`
  if (diffHours === 1) return 'há 1 hora'
  if (diffHours < 24) return `há ${diffHours} horas`
  if (diffDays === 1) return 'ontem'
  if (diffDays < 7) return `há ${diffDays} dias`
  if (diffWeeks === 1) return 'há 1 semana'
  if (diffWeeks < 5) return `há ${diffWeeks} semanas`
  if (diffMonths === 1) return 'há 1 mês'
  if (diffMonths < 12) return `há ${diffMonths} meses`
  if (diffYears === 1) return 'há 1 ano'
  return `há ${diffYears} anos`
}

/**
 * Full absolute date string for title/tooltip usage.
 * e.g. "25 de junho de 2026, 06:30"
 */
export function formatAbsoluteDate(date: string | Date): string {
  const d = typeof date === 'string' ? new Date(date) : date
  return d.toLocaleString('pt-PT', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

// ─────────────────────────────────────────────────────────────────────────────
// formatNumber — compact number formatting
// ─────────────────────────────────────────────────────────────────────────────
export function formatNumber(num: number): string {
  if (num < 1_000) return String(num)
  if (num < 1_000_000) {
    const val = num / 1_000
    return `${val % 1 === 0 ? val.toFixed(0) : val.toFixed(1)}K`
  }
  if (num < 1_000_000_000) {
    const val = num / 1_000_000
    return `${val % 1 === 0 ? val.toFixed(0) : val.toFixed(1)}M`
  }
  const val = num / 1_000_000_000
  return `${val % 1 === 0 ? val.toFixed(0) : val.toFixed(1)}B`
}

// ─────────────────────────────────────────────────────────────────────────────
// generateUsername — derive a username from a display name
// ─────────────────────────────────────────────────────────────────────────────
export function generateUsername(name: string): string {
  const base = name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // strip diacritics
    .replace(/[^a-z0-9_]/g, '_')      // non-alphanumeric → underscore
    .replace(/_+/g, '_')              // collapse consecutive underscores
    .replace(/^_|_$/g, '')            // trim leading/trailing underscores
    .slice(0, 20)

  const suffix = Math.floor(Math.random() * 9000) + 1000
  const candidate = base.length >= APP_CONFIG.limits.minUsernameLength ? base : `user_${suffix}`
  return `${candidate}_${suffix}`
}

// ─────────────────────────────────────────────────────────────────────────────
// validateUsername — returns null if valid, error message if not
// ─────────────────────────────────────────────────────────────────────────────
export function validateUsername(username: string): string | null {
  const { minUsernameLength, maxUsernameLength } = APP_CONFIG.limits
  if (username.length < minUsernameLength)
    return `O nome de utilizador deve ter pelo menos ${minUsernameLength} caracteres`
  if (username.length > maxUsernameLength)
    return `O nome de utilizador não pode ter mais de ${maxUsernameLength} caracteres`
  if (!/^[a-z0-9_]+$/.test(username))
    return 'O nome de utilizador só pode conter letras minúsculas, números e underscore (_)'
  if (/^_|_$/.test(username))
    return 'O nome de utilizador não pode começar nem terminar com underscore'
  if (/__/.test(username))
    return 'O nome de utilizador não pode ter underscores consecutivos'
  return null
}

// ─────────────────────────────────────────────────────────────────────────────
// getInitials — first letter of each word (max 2)
// ─────────────────────────────────────────────────────────────────────────────
export function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('')
}

// ─────────────────────────────────────────────────────────────────────────────
// truncateText — ellipsis truncation
// ─────────────────────────────────────────────────────────────────────────────
export function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text
  return `${text.slice(0, maxLength - 1)}…`
}

// ─────────────────────────────────────────────────────────────────────────────
// extractHashtags — returns unique lowercase hashtag names (without #)
// ─────────────────────────────────────────────────────────────────────────────
export function extractHashtags(text: string): string[] {
  const matches = text.match(/#([a-zA-ZÀ-ÿ0-9_]+)/g) ?? []
  const unique = new Set(matches.map((m) => m.slice(1).toLowerCase()))
  return Array.from(unique)
}

// ─────────────────────────────────────────────────────────────────────────────
// extractMentions — returns unique lowercase usernames (without @)
// ─────────────────────────────────────────────────────────────────────────────
export function extractMentions(text: string): string[] {
  const matches = text.match(/@([a-z0-9_]+)/gi) ?? []
  const unique = new Set(matches.map((m) => m.slice(1).toLowerCase()))
  return Array.from(unique)
}

// ─────────────────────────────────────────────────────────────────────────────
// isValidEmail
// ─────────────────────────────────────────────────────────────────────────────
export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
}

// ─────────────────────────────────────────────────────────────────────────────
// getStorageUrl — full Supabase storage public URL
// ─────────────────────────────────────────────────────────────────────────────
export function getStorageUrl(bucket: string, path: string): string {
  if (!path) return ''
  // If already an absolute URL, return as-is
  if (path.startsWith('http')) return path
  const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? APP_CONFIG.supabaseUrl
  return `${baseUrl}/storage/v1/object/public/${bucket}/${path}`
}

// ─────────────────────────────────────────────────────────────────────────────
// debounce
// ─────────────────────────────────────────────────────────────────────────────
export function debounce<T extends (...args: Parameters<T>) => void>(
  fn: T,
  delay: number
): (...args: Parameters<T>) => void {
  let timer: ReturnType<typeof setTimeout> | null = null
  return (...args: Parameters<T>) => {
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => fn(...args), delay)
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// slugify — URL-safe slug
// ─────────────────────────────────────────────────────────────────────────────
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
}
