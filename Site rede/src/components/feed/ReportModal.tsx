'use client'

import React, { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { reportSchema, type ReportFormData } from '@/lib/validations/post'

interface ReportModalProps {
  isOpen: boolean
  onClose: () => void
  postId?: string
  commentId?: string
  reportedUserId?: string
  reporterId: string
}

export function ReportModal({
  isOpen,
  onClose,
  postId,
  commentId,
  reportedUserId,
  reporterId,
}: ReportModalProps) {
  const supabase = createClient()
  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<ReportFormData>({
    resolver: zodResolver(reportSchema),
    defaultValues: {
      reason: 'spam',
      description: '',
    },
  })

  const onSubmit = async (data: ReportFormData) => {
    setSubmitting(true)
    setError(null)

    try {
      const payload: any = {
        reporter_id: reporterId,
        reason: data.reason,
        description: data.description || null,
        status: 'pending',
      }

      if (postId) payload.post_id = postId
      if (commentId) payload.comment_id = commentId
      if (reportedUserId) payload.reported_user_id = reportedUserId

      const { error: insertError } = await supabase.from('reports').insert(payload)

      if (insertError) throw insertError

      setSuccess(true)
      reset()
    } catch (err: any) {
      setError(err.message || 'Erro ao submeter denúncia. Tente novamente.')
    } finally {
      setSubmitting(false)
    }
  }

  const reasons = [
    { value: 'spam', label: 'Spam / Publicidade não desejada' },
    { value: 'harassment', label: 'Assédio / Bullying' },
    { value: 'inappropriate', label: 'Conteúdo impróprio / Sensível' },
    { value: 'fake', label: 'Conta falsa / Usurpação de identidade' },
    { value: 'other', label: 'Outro motivo' },
  ]

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Denunciar conteúdo">
      {success ? (
        <div className="space-y-4 text-center py-4 animate-fade-in">
          <div className="w-12 h-12 bg-green-500/10 text-green-500 rounded-full flex items-center justify-center mx-auto mb-3">
            ✓
          </div>
          <h3 className="font-bold text-lg">Denúncia recebida</h3>
          <p className="text-sm text-muted-foreground">
            Agradecemos a tua ajuda em manter a nossa comunidade segura. A equipa de moderação irá analisar este conteúdo brevemente.
          </p>
          <Button variant="secondary" onClick={onClose} className="mt-2 w-full">
            Fechar
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-sm text-red-500">
              {error}
            </div>
          )}

          <div>
            <span className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
              Qual é o motivo da denúncia?
            </span>
            <div className="space-y-2.5">
              {reasons.map((reason) => (
                <label
                  key={reason.value}
                  className="flex items-center gap-3 px-4 py-3 rounded-xl border border-border bg-card hover:bg-accent cursor-pointer transition-colors"
                >
                  <input
                    type="radio"
                    value={reason.value}
                    {...register('reason')}
                    className="w-4 h-4 text-primary focus:ring-primary focus:ring-offset-0"
                    disabled={submitting}
                  />
                  <span className="text-sm font-medium">{reason.label}</span>
                </label>
              ))}
            </div>
            {errors.reason && (
              <p className="text-xs text-red-500 mt-1">{errors.reason.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
              Detalhes adicionais (opcional)
            </label>
            <textarea
              {...register('description')}
              placeholder="Explica com mais detalhes porque consideras que este conteúdo viola os nossos termos..."
              rows={3}
              maxLength={500}
              className="w-full px-4 py-3 rounded-xl border border-border bg-card text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all duration-200 resize-none text-sm"
              disabled={submitting}
            />
            {errors.description && (
              <p className="text-xs text-red-500 mt-1">{errors.description.message}</p>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>
              Cancelar
            </Button>
            <Button type="submit" loading={submitting} className="px-8">
              Enviar denúncia
            </Button>
          </div>
        </form>
      )}
    </Modal>
  )
}
