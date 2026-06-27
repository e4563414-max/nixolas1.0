'use client'

import React, { useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { useDropzone } from 'react-dropzone'
import { Image, Video, X, Loader2 } from 'lucide-react'
import NextImage from 'next/image'

interface CreateStoryModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess?: () => void
}

export function CreateStoryModal({ isOpen, onClose, onSuccess }: CreateStoryModalProps) {
  const supabase = createClient()

  const [mediaFile, setMediaFile] = useState<{ file: File; preview: string; type: 'image' | 'video' } | null>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const onDrop = useCallback((acceptedFiles: File[]) => {
    if (acceptedFiles.length === 0) return
    const file = acceptedFiles[0]
    const isVideo = file.type.startsWith('video/')
    setMediaFile({
      file,
      preview: URL.createObjectURL(file),
      type: isVideo ? 'video' : 'image'
    })
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'image/*': ['.jpeg', '.jpg', '.png', '.webp'],
      'video/*': ['.mp4', '.quicktime', '.webm']
    },
    maxFiles: 1
  })

  const removeMedia = () => {
    if (mediaFile) {
      URL.revokeObjectURL(mediaFile.preview)
      setMediaFile(null)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!mediaFile) {
      setError('Por favor selecione uma imagem ou vídeo para publicar.')
      return
    }

    setUploading(true)
    setError(null)

    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('Não autenticado')

      // Upload file to Supabase Storage 'stories' bucket
      const fileExt = mediaFile.file.name.split('.').pop()
      const fileName = `${user.id}/${Date.now()}.${fileExt}`

      const { error: uploadError } = await supabase.storage
        .from('stories')
        .upload(fileName, mediaFile.file, {
          cacheControl: '3600',
          upsert: false
        })

      if (uploadError) throw uploadError

      // Insert story record
      const { error: insertError } = await supabase
        .from('stories')
        .insert({
          user_id: user.id,
          media_url: fileName,
          media_type: mediaFile.type,
          duration: mediaFile.type === 'video' ? 15 : 5 // 15 seconds for video, 5 for image
        })

      if (insertError) throw insertError

      removeMedia()
      onClose()
      if (onSuccess) onSuccess()
    } catch (err: any) {
      setError(err.message || 'Erro ao publicar story. Tente novamente.')
    } finally {
      setUploading(false)
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Adicionar ao Story" size="md">
      <div className="flex flex-col gap-4">
        {error && (
          <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-sm text-red-500">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {!mediaFile ? (
            <div
              {...getRootProps()}
              className={`border-2 border-dashed border-border rounded-2xl p-8 text-center cursor-pointer transition-colors ${
                isDragActive ? 'border-primary bg-primary/5' : 'hover:bg-accent/50'
              }`}
            >
              <input {...getInputProps()} />
              <div className="flex flex-col items-center gap-2">
                <div className="w-12 h-12 bg-primary/10 text-primary rounded-full flex items-center justify-center mb-2">
                  <Image className="w-6 h-6" />
                </div>
                <p className="font-semibold text-sm">Arrasta uma foto ou vídeo aqui</p>
                <p className="text-xs text-muted-foreground">O story desaparecerá após 24 horas</p>
                <Button type="button" variant="secondary" size="sm" className="mt-2">
                  Selecionar ficheiro
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="relative aspect-[9/16] max-h-[50vh] bg-black rounded-2xl overflow-hidden group mx-auto">
                {mediaFile.type === 'video' ? (
                  <video src={mediaFile.preview} className="w-full h-full object-contain" controls muted />
                ) : (
                  <NextImage src={mediaFile.preview} alt="Story preview" fill className="object-contain" />
                )}
                <button
                  type="button"
                  onClick={removeMedia}
                  className="absolute top-3 right-3 p-2 bg-black/70 hover:bg-black text-white rounded-full transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center justify-end gap-3">
                <Button type="button" variant="outline" onClick={onClose} disabled={uploading}>
                  Cancelar
                </Button>
                <Button type="submit" loading={uploading} className="px-8">
                  Partilhar no story
                </Button>
              </div>
            </div>
          )}
        </form>
      </div>
    </Modal>
  )
}
