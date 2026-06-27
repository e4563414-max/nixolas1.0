'use client'

import React, { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { APP_CONFIG } from '@/config/app'
import { Loader2, CheckCircle2, XCircle } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { registerSchema, type RegisterFormData } from '@/lib/validations/auth'

export default function RegisterPage() {
  const router = useRouter()
  const supabase = createClient()

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  // Username status state
  const [usernameStatus, setUsernameStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle')
  const [usernameDebounced, setUsernameDebounced] = useState('')

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
    mode: 'onChange',
  })

  const usernameValue = watch('username')
  const passwordValue = watch('password')

  // Debounce username input
  useEffect(() => {
    if (!usernameValue) {
      setUsernameStatus('idle')
      return
    }

    // Clean username input (lowercase, alphanumeric + underscore)
    const cleaned = usernameValue.toLowerCase().replace(/[^a-z0-9_]/g, '')
    if (cleaned !== usernameValue) {
      setValue('username', cleaned, { shouldValidate: true })
    }

    if (cleaned.length < 3 || cleaned.length > 30) {
      setUsernameStatus('idle')
      return
    }

    setUsernameStatus('checking')
    const timer = setTimeout(() => {
      setUsernameDebounced(cleaned)
    }, 500)

    return () => clearTimeout(timer)
  }, [usernameValue, setValue])

  // Check username uniqueness in DB
  useEffect(() => {
    if (!usernameDebounced) return

    const checkUsername = async () => {
      try {
        const { data, error: queryError } = await supabase
          .from('profiles')
          .select('username')
          .eq('username', usernameDebounced)
          .maybeSingle()

        if (queryError) {
          setUsernameStatus('idle')
          return
        }

        if (data) {
          setUsernameStatus('taken')
        } else {
          setUsernameStatus('available')
        }
      } catch {
        setUsernameStatus('idle')
      }
    }

    checkUsername()
  }, [usernameDebounced, supabase])

  // Password strength logic
  const getPasswordStrength = (pass: string) => {
    if (!pass) return { score: 0, label: '', color: '' }
    let score = 0
    if (pass.length >= 8) score++
    if (/[A-Z]/.test(pass)) score++
    if (/[0-9]/.test(pass)) score++
    if (/[^A-Za-z0-9]/.test(pass)) score++

    if (score <= 1) return { score, label: 'Fraca', color: 'bg-red-500' }
    if (score === 2) return { score, label: 'Média', color: 'bg-yellow-500' }
    return { score, label: 'Forte', color: 'bg-green-500' }
  }

  const strength = getPasswordStrength(passwordValue || '')

  const onSubmit = async (data: RegisterFormData) => {
    if (usernameStatus === 'taken') {
      setError('Este nome de utilizador já está a ser utilizado.')
      return
    }

    setLoading(true)
    setError(null)
    setSuccess(null)

    try {
      // 1. Double check username availability
      const { data: userExists } = await supabase
        .from('profiles')
        .select('username')
        .eq('username', data.username)
        .maybeSingle()

      if (userExists) {
        setError('Este nome de utilizador já está a ser utilizado.')
        setUsernameStatus('taken')
        setLoading(false)
        return
      }

      // 2. Sign up on Supabase Auth
      const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
        email: data.email,
        password: data.password,
        options: {
          data: {
            display_name: data.displayName,
            username: data.username,
          },
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      })

      if (signUpError) {
        setError(signUpError.message)
        setLoading(false)
        return
      }

      if (signUpData.user && signUpData.session) {
        // Logged in immediately (email confirmation disabled or already confirmed)
        router.push('/feed')
        router.refresh()
      } else {
        // Confirmation email sent
        setSuccess('Registo efetuado! Por favor, verifica o teu email para confirmares a tua conta.')
        setLoading(false)
      }
    } catch (err: any) {
      setError('Ocorreu um erro inesperado. Tente novamente.')
      setLoading(false)
    }
  }

  return (
    <div className="bg-card border border-border rounded-2xl p-8 shadow-glass dark:shadow-glass-dark animate-slide-up">
      <div className="mb-6 text-center">
        <h2 className="text-2xl font-bold tracking-tight">Criar Conta</h2>
        <p className="text-sm text-muted-foreground mt-1">Regista-te no {APP_CONFIG.name} para partilhares momentos</p>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-sm text-red-500 animate-fade-in">
          {error}
        </div>
      )}

      {success && (
        <div className="mb-4 p-3 bg-green-500/10 border border-green-500/30 rounded-xl text-sm text-green-600 dark:text-green-400 animate-fade-in">
          {success}
        </div>
      )}

      {!success && (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Nome de Exibição
            </label>
            <input
              type="text"
              {...register('displayName')}
              placeholder="O teu nome"
              className="w-full px-4 py-3 rounded-xl border border-border bg-card text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all duration-200"
              disabled={loading}
            />
            {errors.displayName && (
              <p className="text-xs text-red-500 mt-1">{errors.displayName.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Nome de Utilizador
            </label>
            <div className="relative">
              <input
                type="text"
                {...register('username')}
                placeholder="nome_utilizador"
                className="w-full pl-4 pr-10 py-3 rounded-xl border border-border bg-card text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all duration-200"
                disabled={loading}
              />
              <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center">
                {usernameStatus === 'checking' && (
                  <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                )}
                {usernameStatus === 'available' && (
                  <CheckCircle2 className="w-5 h-5 text-green-500" />
                )}
                {usernameStatus === 'taken' && (
                  <XCircle className="w-5 h-5 text-red-500" />
                )}
              </div>
            </div>
            {errors.username && (
              <p className="text-xs text-red-500 mt-1">{errors.username.message}</p>
            )}
            {usernameStatus === 'taken' && (
              <p className="text-xs text-red-500 mt-1">Este nome de utilizador já está registado.</p>
            )}
            {usernameStatus === 'available' && (
              <p className="text-xs text-green-500 mt-1">Nome de utilizador disponível!</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Email
            </label>
            <input
              type="email"
              {...register('email')}
              placeholder="exemplo@email.com"
              className="w-full px-4 py-3 rounded-xl border border-border bg-card text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all duration-200"
              disabled={loading}
            />
            {errors.email && (
              <p className="text-xs text-red-500 mt-1">{errors.email.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Palavra-passe
            </label>
            <input
              type="password"
              {...register('password')}
              placeholder="••••••••"
              className="w-full px-4 py-3 rounded-xl border border-border bg-card text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all duration-200"
              disabled={loading}
            />
            {errors.password && (
              <p className="text-xs text-red-500 mt-1">{errors.password.message}</p>
            )}
            {passwordValue && (
              <div className="mt-2 animate-fade-in">
                <div className="flex justify-between items-center text-xs mb-1">
                  <span className="text-muted-foreground">Força da palavra-passe:</span>
                  <span className="font-semibold">{strength.label}</span>
                </div>
                <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${strength.color}`}
                    style={{ width: `${(strength.score / 4) * 100}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Confirmar Palavra-passe
            </label>
            <input
              type="password"
              {...register('confirmPassword')}
              placeholder="••••••••"
              className="w-full px-4 py-3 rounded-xl border border-border bg-card text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all duration-200"
              disabled={loading}
            />
            {errors.confirmPassword && (
              <p className="text-xs text-red-500 mt-1">{errors.confirmPassword.message}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-semibold text-white bg-brand-gradient hover:opacity-90 active:scale-95 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>A criar conta...</span>
              </>
            ) : (
              <span>Criar Conta</span>
            )}
          </button>
        </form>
      )}

      <p className="text-center text-sm text-muted-foreground mt-6">
        Já tens conta?{' '}
        <Link href="/login" className="font-semibold text-primary hover:underline">
          Entra aqui
        </Link>
      </p>
    </div>
  )
}
