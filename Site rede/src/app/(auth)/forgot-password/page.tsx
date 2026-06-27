'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { APP_CONFIG } from '@/config/app'
import { Loader2, ArrowLeft, Mail } from 'lucide-react'

export default function ForgotPasswordPage() {
  const supabase = createClient()
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email) {
      setError('Por favor insira o seu email.')
      return
    }

    setLoading(true)
    setError(null)

    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      })

      if (resetError) {
        setError(resetError.message)
        setLoading(false)
        return
      }

      setSuccess(true)
      setLoading(false)
    } catch (err: any) {
      setError('Erro ao enviar o link de recuperação. Tente novamente.')
      setLoading(false)
    }
  }

  return (
    <div className="bg-card border border-border rounded-2xl p-8 shadow-glass dark:shadow-glass-dark animate-slide-up">
      <div className="mb-6 text-center">
        <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-3 text-primary">
          <Mail className="w-6 h-6" />
        </div>
        <h2 className="text-2xl font-bold tracking-tight">Recuperar palavra-passe</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Enviaremos um link para redefinires a tua palavra-passe.
        </p>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-sm text-red-500 animate-fade-in">
          {error}
        </div>
      )}

      {success ? (
        <div className="space-y-4 animate-fade-in">
          <div className="p-4 bg-green-500/10 border border-green-500/30 rounded-xl text-sm text-green-600 dark:text-green-400 text-center">
            Email enviado com sucesso! Verifica a tua caixa de entrada para continuar.
          </div>
          <Link
            href="/login"
            className="w-full flex items-center justify-center gap-2 px-6 py-3 rounded-xl border border-border bg-card hover:bg-accent text-foreground font-semibold active:scale-95 transition-all duration-200"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Voltar ao login</span>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Email da tua conta
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="exemplo@email.com"
              className="w-full px-4 py-3 rounded-xl border border-border bg-card text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all duration-200"
              disabled={loading}
              required
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-semibold text-white bg-brand-gradient hover:opacity-90 active:scale-95 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>A enviar link...</span>
              </>
            ) : (
              <span>Enviar link de recuperação</span>
            )}
          </button>

          <Link
            href="/login"
            className="w-full flex items-center justify-center gap-2 px-6 py-3 rounded-xl border border-border bg-card hover:bg-accent text-foreground font-semibold active:scale-95 transition-all duration-200"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Voltar ao login</span>
          </Link>
        </form>
      )}
    </div>
  )
}
