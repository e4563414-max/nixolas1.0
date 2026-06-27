'use client'

import React, { useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Image, Video, MapPin, X, Loader2, Smile } from 'lucide-react'
import { useDropzone } from 'react-dropzone'
import NextImage from 'next/image'

interface CreatePostModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess?: () => void
}

export function CreatePostModal({ isOpen, onClose, onSuccess }: CreatePostModalProps) {
  const supabase = createClient()
  
  const [caption, setCaption] = useState('')
  const [location, setLocation] = useState('')
  const [mediaFiles, setMediaFiles] = useState<{ file: File; preview: string; type: 'image' | 'video' }[]>([])
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const mapped = acceptedFiles.map(file => {
      const isVideo = file.type.startsWith('video/')
      return {
        file,
        preview: URL.createObjectURL(file),
        type: (isVideo ? 'video' : 'image') as 'image' | 'video'
      }
    })
    setMediaFiles(prev => [...prev, ...mapped].slice(0, 10)) // limit to 10 files
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'image/*': ['.jpeg', '.jpg', '.png', '.gif', '.webp'],
      'video/*': ['.mp4', '.mov', '.webm']
    },
    maxFiles: 10
  })

  const removeMedia = (index: number) => {
    setMediaFiles(prev => {
      const copy = [...prev]
      URL.revokeObjectURL(copy[index].preview)
      copy.splice(index, 1)
      return copy
    })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!caption && mediaFiles.length === 0) {
      setError('Por favor adicione uma legenda ou mídia para publicar.')
      return
    }

    setUploading(true)
    setError(null)

    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('Não autenticado')

      // Determine post type
      let type: 'text' | 'photo' | 'video' | 'gif' = 'text'
      if (mediaFiles.length > 0) {
        const hasVideo = mediaFiles.some(m => m.type === 'video')
        const firstFile = mediaFiles[0].file
        const isGif = firstFile.type === 'image/gif'
        type = hasVideo ? 'video' : (isGif ? 'gif' : 'photo')
      }

      // 1. Insert post first
      const { data: postData, error: postError } = await supabase
        .from('posts')
        .insert({
          user_id: user.id,
          caption: caption || null,
          location: location || null,
          type
        })
        .select()
        .single()

      if (postError) throw postError

      // 2. Upload and insert media if present
      if (mediaFiles.length > 0) {
        const mediaPromises = mediaFiles.map(async (media, index) => {
          const fileExt = media.file.name.split('.').pop()
          const fileName = `${user.id}/${postData.id}_${index}_${Date.now()}.${fileExt}`
          const bucketName = media.type === 'video' ? 'videos' : 'posts'

          const { error: uploadError } = await supabase.storage
            .from(bucketName)
            .upload(fileName, media.file, {
              cacheControl: '3600',
              upsert: false
            })

          if (uploadError) throw uploadError

          // Insert media record
          const { error: mediaInsertError } = await supabase
            .from('post_media')
            .insert({
              post_id: postData.id,
              url: fileName,
              type: media.type,
              display_order: index
            })

          if (mediaInsertError) throw mediaInsertError
        })

        await Promise.all(mediaPromises)
      }

      // 3. Process hashtags
      const hashtags = caption.match(/#[a-zA-Z0-9_]+/g) || []
      if (hashtags.length > 0) {
        const hashtagPromises = hashtags.map(async (tag) => {
          const cleanTagName = tag.replace('#', '').toLowerCase()
          
          // Upsert hashtag
          const { data: tagData, error: tagError } = await supabase
            .from('hashtags')
            .insert({ name: cleanTagName })
            .select()
            .onConflict('name')
            .ignore()
          
          let tagId: string
          
          if (tagData && tagData[0]) {
            tagId = tagData[0].id
          } else {
            // Retrieve if existing
            const { data: tagFetched } = await supabase
              .from('hashtags')
              .select('id')
              .eq('name', cleanTagName)
              .single()
            tagId = tagFetched?.id || ''
          }

          if (tagId) {
            await supabase
              .from('post_hashtags')
              .insert({
                post_id: postData.id,
                hashtag_id: tagId
              })
          }
        })

        await Promise.all(hashtagPromises)
      }

      setCaption('')
      setLocation('')
      setMediaFiles([])
      onClose()
      if (onSuccess) onSuccess()
    } catch (err: any) {
      setError(err.message || 'Erro ao publicar. Tente novamente.')
    } finally {
      setUploading(false)
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Criar nova publicação" size="lg">
      <div className="flex flex-col gap-4">
        {error && (
          <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-sm text-red-500">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Media dropzone / preview */}
          {mediaFiles.length === 0 ? (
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
                <p className="font-semibold text-sm">Arrasta fotos e vídeos aqui</p>
                <p className="text-xs text-muted-foreground">Suporta imagens (PNG, JPG, WEBP, GIF) e vídeos (MP4)</p>
                <Button type="button" variant="secondary" size="sm" className="mt-2">
                  Selecionar no computador
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-muted-foreground uppercase">Mídia Selecionada ({mediaFiles.length}/10)</span>
                <button
                  type="button"
                  onClick={() => setMediaFiles([])}
                  className="text-xs text-red-500 font-semibold hover:underline"
                >
                  Limpar tudo
                </button>
              </div>
              <div className="grid grid-cols-5 gap-2 overflow-x-auto pb-2">
                {mediaFiles.map((media, i) => (
                  <div key={i} className="relative aspect-square bg-accent rounded-xl overflow-hidden group">
                    {media.type === 'video' ? (
                      <video src={media.preview} className="w-full h-full object-cover" muted />
                    ) : (
                      <NextImage src={media.preview} alt="Preview" fill className="object-cover" />
                    )}
                    <button
                      type="button"
                      onClick={() => removeMedia(i)}
                      className="absolute top-1 right-1 p-1 bg-black/70 hover:bg-black text-white rounded-full transition-colors"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
                {mediaFiles.length < 10 && (
                  <div
                    {...getRootProps()}
                    className="aspect-square border-2 border-dashed border-border rounded-xl flex items-center justify-center hover:bg-accent cursor-pointer transition-colors"
                  >
                    <input {...getInputProps()} />
                    <PlusSquare className="w-5 h-5 text-muted-foreground" />
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Caption textarea */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
              Legenda
            </label>
            <div className="relative">
              <textarea
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Escreve uma legenda... Usa #hashtags ou menciona @alguem"
                rows={4}
                maxLength={2200}
                className="w-full px-4 py-3 rounded-xl border border-border bg-card text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all duration-200 resize-none text-sm"
                disabled={uploading}
              />
              <div className="absolute right-3 bottom-3 text-xs text-muted-foreground">
                {caption.length}/2200
              </div>
            </div>
          </div>

          {/* Location input */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
              Localização (opcional)
            </label>
            <div className="relative">
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Adicionar localização..."
                className="w-full pl-10 pr-4 py-3 rounded-xl border border-border bg-card text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all duration-200 text-sm"
                disabled={uploading}
              />
              <MapPin className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
            </div>
          </div>

          {/* Form Actions */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={uploading}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={uploading || (!caption && mediaFiles.length === 0)}
              loading={uploading}
              className="px-8"
            >
              Publicar
            </Button>
          </div>
        </form>
      </div>
    </Modal>
  )
}
