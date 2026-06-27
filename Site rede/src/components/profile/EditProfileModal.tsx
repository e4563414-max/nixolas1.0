'use client'

import React, { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Profile } from '@/types/database'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { editProfileSchema, type EditProfileFormData } from '@/lib/validations/post'
import { Camera, Loader2, CheckCircle2, XCircle } from 'lucide-react'
import { getStorageUrl } from '@/lib/utils'
import Image from 'next/image'

interface EditProfileModalProps {
  isOpen: boolean
  onClose: () => void
  profile: Profile
  onSuccess?: () => void
}

export function EditProfileModal({ isOpen, onClose, profile, onSuccess }: EditProfileModalProps) {
  const supabase = createClient()

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Username status & cooldown
  const [usernameStatus, setUsernameStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle')
  const [usernameDebounced, setUsernameDebounced] = useState('')
  const [cooldownRemaining, setCooldownRemaining] = useState(0)

  // File states
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [avatarPreview, setAvatarPreview] = useState<string | null>(
    profile.avatar_url ? getStorageUrl('avatars', profile.avatar_url) : null
  )

  const [coverFile, setCoverFile] = useState<File | null>(null)
  const [coverPreview, setCoverPreview] = useState<string | null>(
    profile.cover_url ? getStorageUrl('covers', profile.cover_url) : null
  )

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<EditProfileFormData>({
    resolver: zodResolver(editProfileSchema),
    defaultValues: {
      displayName: profile.display_name,
      username: profile.username,
      bio: profile.bio || '',
      isPrivate: profile.is_private,
    },
  })

  const usernameValue = watch('username')
  const bioValue = watch('bio')

  // Calculate cooldown from username_changed_at
  useEffect(() => {
    if (!profile.username_changed_at) return

    const checkCooldown = () => {
      const changedAt = new Date(profile.username_changed_at!).getTime()
      const now = Date.now()
      const diffSeconds = Math.floor((now - changedAt) / 1000)
      const COOLDOWN_PERIOD = 30 // 30 seconds limit

      if (diffSeconds < COOLDOWN_PERIOD) {
        setCooldownRemaining(COOLDOWN_PERIOD - diffSeconds)
      } else {
        setCooldownRemaining(0)
      }
    }

    checkCooldown()
    const timer = setInterval(checkCooldown, 1000)

    return () => clearInterval(timer)
  }, [profile.username_changed_at])

  // Debounce username input
  useEffect(() => {
    if (!usernameValue || usernameValue === profile.username) {
      setUsernameStatus('idle')
      return
    }

    const cleaned = usernameValue.toLowerCase().replace(/[^a-z0-9_]/g, '')
    if (cleaned !== usernameValue) {
      setValue('username', cleaned)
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
  }, [usernameValue, profile.username, setValue])

  // Verify username in database
  useEffect(() => {
    if (!usernameDebounced) return

    const checkUsername = async () => {
      try {
        const { data } = await supabase
          .from('profiles')
          .select('username')
          .eq('username', usernameDebounced)
          .maybeSingle()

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

  // Avatar select
  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0]
      setAvatarFile(file)
      setAvatarPreview(URL.createObjectURL(file))
    }
  }

  // Cover select
  const handleCoverChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0]
      setCoverFile(file)
      setCoverPreview(URL.createObjectURL(file))
    }
  }

  const onSubmit = async (data: EditProfileFormData) => {
    const isUsernameChanged = data.username !== profile.username

    if (isUsernameChanged && usernameStatus === 'taken') {
      setError('Este nome de utilizador já está em uso.')
      return
    }

    if (isUsernameChanged && cooldownRemaining > 0) {
      setError(`Apenas podes alterar o teu nome de utilizador a cada 30 segundos. Aguarda mais ${cooldownRemaining}s.`)
      return
    }

    setLoading(true)
    setError(null)

    try {
      let avatarUrl = profile.avatar_url
      let coverUrl = profile.cover_url

      // Upload avatar if changed
      if (avatarFile) {
        const avatarExt = avatarFile.name.split('.').pop()
        const avatarPath = `${profile.id}/avatar_${Date.now()}.${avatarExt}`
        
        const { error: uploadErr } = await supabase.storage
          .from('avatars')
          .upload(avatarPath, avatarFile, { cacheControl: '3600', upsert: true })

        if (uploadErr) throw uploadErr
        avatarUrl = avatarPath
      }

      // Upload cover if changed
      if (coverFile) {
        const coverExt = coverFile.name.split('.').pop()
        const coverPath = `${profile.id}/cover_${Date.now()}.${coverExt}`
        
        const { error: uploadErr } = await supabase.storage
          .from('covers')
          .upload(coverPath, coverFile, { cacheControl: '3600', upsert: true })

        if (uploadErr) throw uploadErr
        coverUrl = coverPath
      }

      const updatePayload: any = {
        display_name: data.displayName,
        bio: data.bio || null,
        is_private: data.isPrivate,
        avatar_url: avatarUrl,
        cover_url: coverUrl,
        updated_at: new Date().toISOString()
      }

      if (isUsernameChanged) {
        updatePayload.username = data.username
        updatePayload.username_changed_at = new Date().toISOString()
      }

      const { error: updateErr } = await supabase
        .from('profiles')
        .update(updatePayload)
        .eq('id', profile.id)

      if (updateErr) throw updateErr

      onClose()
      if (onSuccess) onSuccess()
    } catch (err: any) {
      setError(err.message || 'Erro ao guardar as alterações. Tente novamente.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Editar Perfil" size="lg">
      <div className="flex flex-col gap-4">
        {error && (
          <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-sm text-red-500">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          {/* Cover & Avatar Header */}
          <div className="relative">
            {/* Cover upload */}
            <div className="h-32 bg-accent rounded-xl overflow-hidden relative border border-border group">
              {coverPreview ? (
                <Image src={coverPreview} alt="Capa" fill className="object-cover" />
              ) : (
                <div className="w-full h-full bg-accent" />
              )}
              <label className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center cursor-pointer transition-opacity">
                <Camera className="w-6 h-6 text-white" />
                <input type="file" onChange={handleCoverChange} className="hidden" accept="image/*" />
              </label>
            </div>

            {/* Avatar upload */}
            <div className="absolute -bottom-8 left-6 w-20 h-20 rounded-full border-4 border-background bg-accent overflow-hidden relative group shrink-0">
              {avatarPreview ? (
                <Image src={avatarPreview} alt="Avatar" fill className="object-cover" />
              ) : (
                <div className="w-full h-full bg-accent" />
              )}
              <label className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center cursor-pointer transition-opacity rounded-full">
                <Camera className="w-5 h-5 text-white" />
                <input type="file" onChange={handleAvatarChange} className="hidden" accept="image/*" />
              </label>
            </div>
          </div>

          <div className="pt-4 space-y-4">
            {/* Display Name */}
            <Input
              label="Nome de Exibição"
              {...register('displayName')}
              error={errors.displayName?.message}
              disabled={loading}
            />

            {/* Username */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                Nome de Utilizador
              </label>
              <div className="relative">
                <input
                  type="text"
                  {...register('username')}
                  className="w-full pl-4 pr-10 py-3 rounded-xl border border-border bg-card text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all duration-200 text-sm"
                  disabled={loading}
                />
                <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center">
                  {usernameStatus === 'checking' && <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />}
                  {usernameStatus === 'available' && <CheckCircle2 className="w-5 h-5 text-green-500" />}
                  {usernameStatus === 'taken' && <XCircle className="w-5 h-5 text-red-500" />}
                </div>
              </div>
              {errors.username && <p className="text-xs text-red-500 mt-1">{errors.username.message}</p>}
              {usernameStatus === 'taken' && <p className="text-xs text-red-500 mt-1">Nome de utilizador indisponível.</p>}
              {cooldownRemaining > 0 && (
                <p className="text-xs text-yellow-500 mt-1">
                  Podes alterar o nome de utilizador novamente em {cooldownRemaining} segundos.
                </p>
              )}
            </div>

            {/* Bio */}
            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Biografia
                </label>
                <span className="text-xs text-muted-foreground">{bioValue?.length || 0}/150</span>
              </div>
              <textarea
                {...register('bio')}
                className="w-full px-4 py-3 rounded-xl border border-border bg-card text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all duration-200 resize-none text-sm"
                rows={3}
                maxLength={150}
                placeholder="Escreve algo sobre ti..."
                disabled={loading}
              />
              {errors.bio && <p className="text-xs text-red-500 mt-1">{errors.bio.message}</p>}
            </div>

            {/* Privacy switch */}
            <div className="flex items-center justify-between px-4 py-3 bg-accent/20 rounded-xl">
              <div>
                <span className="block text-sm font-semibold text-foreground">Conta Privada</span>
                <span className="block text-xs text-muted-foreground">
                  Apenas seguidores aprovados podem ver as tuas publicações.
                </span>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  {...register('isPrivate')}
                  className="sr-only peer"
                  disabled={loading}
                />
                <div className="w-11 h-6 bg-accent peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-border after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
              </label>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
              Cancelar
            </Button>
            <Button type="submit" loading={loading} className="px-8">
              Guardar alterações
            </Button>
          </div>
        </form>
      </div>
    </Modal>
  )
}
