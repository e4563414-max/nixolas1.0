import { z } from 'zod'

// ─────────────────────────────────────────────────────────────────────────────
// Post type enum (shared)
// ─────────────────────────────────────────────────────────────────────────────
const postTypeEnum = z.enum(['text', 'photo', 'video', 'gif'], {
  required_error: 'O tipo de publicação é obrigatório',
  invalid_type_error: 'Tipo de publicação inválido',
})

// ─────────────────────────────────────────────────────────────────────────────
// Create post schema
// ─────────────────────────────────────────────────────────────────────────────
export const createPostSchema = z
  .object({
    caption: z
      .string()
      .max(2200, 'A legenda não pode ter mais de 2200 caracteres')
      .optional()
      .transform((val) => (val?.trim() === '' ? undefined : val?.trim())),
    location: z
      .string()
      .max(100, 'A localização não pode ter mais de 100 caracteres')
      .optional()
      .transform((val) => (val?.trim() === '' ? undefined : val?.trim())),
    type: postTypeEnum,
  })
  .refine(
    (data) => {
      // Text posts must have a caption
      if (data.type === 'text' && !data.caption) return false
      return true
    },
    {
      message: 'As publicações de texto devem ter uma legenda',
      path: ['caption'],
    }
  )

export type CreatePostFormData = z.infer<typeof createPostSchema>

// ─────────────────────────────────────────────────────────────────────────────
// Edit post schema
// ─────────────────────────────────────────────────────────────────────────────
export const editPostSchema = z.object({
  caption: z
    .string()
    .max(2200, 'A legenda não pode ter mais de 2200 caracteres')
    .optional()
    .transform((val) => (val?.trim() === '' ? undefined : val?.trim())),
  location: z
    .string()
    .max(100, 'A localização não pode ter mais de 100 caracteres')
    .optional()
    .transform((val) => (val?.trim() === '' ? undefined : val?.trim())),
})

export type EditPostFormData = z.infer<typeof editPostSchema>

// ─────────────────────────────────────────────────────────────────────────────
// Create comment schema
// ─────────────────────────────────────────────────────────────────────────────
export const createCommentSchema = z.object({
  content: z
    .string({ required_error: 'O comentário não pode estar vazio' })
    .min(1, 'O comentário não pode estar vazio')
    .max(500, 'O comentário não pode ter mais de 500 caracteres')
    .transform((val) => val.trim()),
})

export type CreateCommentFormData = z.infer<typeof createCommentSchema>

// ─────────────────────────────────────────────────────────────────────────────
// Report schema
// ─────────────────────────────────────────────────────────────────────────────
const reportReasonEnum = z.enum(
  ['spam', 'harassment', 'inappropriate', 'fake', 'other'],
  {
    required_error: 'Seleciona o motivo da denúncia',
    invalid_type_error: 'Motivo inválido',
  }
)

export const reportSchema = z.object({
  reason: reportReasonEnum,
  description: z
    .string()
    .max(500, 'A descrição não pode ter mais de 500 caracteres')
    .optional()
    .transform((val) => (val?.trim() === '' ? undefined : val?.trim())),
})

export type ReportFormData = z.infer<typeof reportSchema>

// ─────────────────────────────────────────────────────────────────────────────
// Profile edit schema
// ─────────────────────────────────────────────────────────────────────────────
export const editProfileSchema = z.object({
  displayName: z
    .string({ required_error: 'O nome é obrigatório' })
    .min(2, 'O nome deve ter pelo menos 2 caracteres')
    .max(50, 'O nome não pode ter mais de 50 caracteres')
    .transform((val) => val.trim()),
  username: z
    .string({ required_error: 'O nome de utilizador é obrigatório' })
    .min(3, 'O nome de utilizador deve ter pelo menos 3 caracteres')
    .max(30, 'O nome de utilizador não pode ter mais de 30 caracteres')
    .regex(
      /^[a-z0-9_]+$/,
      'O nome de utilizador só pode conter letras minúsculas, números e underscore'
    )
    .transform((val) => val.toLowerCase()),
  bio: z
    .string()
    .max(150, 'A biografia não pode ter mais de 150 caracteres')
    .optional()
    .transform((val) => (val?.trim() === '' ? undefined : val?.trim())),
  is_private: z.boolean().optional().default(false),
})

export type EditProfileFormData = z.infer<typeof editProfileSchema>
