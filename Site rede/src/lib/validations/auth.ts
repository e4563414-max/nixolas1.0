import { z } from 'zod'

// ─────────────────────────────────────────────────────────────────────────────
// Login schema
// ─────────────────────────────────────────────────────────────────────────────
export const loginSchema = z.object({
  email: z
    .string({ required_error: 'O email é obrigatório' })
    .min(1, 'O email é obrigatório')
    .email('Introduz um email válido'),
  password: z
    .string({ required_error: 'A palavra-passe é obrigatória' })
    .min(6, 'A palavra-passe deve ter pelo menos 6 caracteres'),
})

export type LoginFormData = z.infer<typeof loginSchema>

// ─────────────────────────────────────────────────────────────────────────────
// Register schema
// ─────────────────────────────────────────────────────────────────────────────
export const registerSchema = z
  .object({
    email: z
      .string({ required_error: 'O email é obrigatório' })
      .min(1, 'O email é obrigatório')
      .email('Introduz um email válido'),
    password: z
      .string({ required_error: 'A palavra-passe é obrigatória' })
      .min(8, 'A palavra-passe deve ter pelo menos 8 caracteres')
      .regex(/[A-Z]/, 'A palavra-passe deve conter pelo menos uma letra maiúscula')
      .regex(/[0-9]/, 'A palavra-passe deve conter pelo menos um número'),
    confirmPassword: z
      .string({ required_error: 'Confirma a tua palavra-passe' })
      .min(1, 'Confirma a tua palavra-passe'),
    displayName: z
      .string({ required_error: 'O nome é obrigatório' })
      .min(2, 'O nome deve ter pelo menos 2 caracteres')
      .max(50, 'O nome não pode ter mais de 50 caracteres')
      .trim(),
    username: z
      .string({ required_error: 'O nome de utilizador é obrigatório' })
      .min(3, 'O nome de utilizador deve ter pelo menos 3 caracteres')
      .max(30, 'O nome de utilizador não pode ter mais de 30 caracteres')
      .regex(
        /^[a-z0-9_]+$/,
        'O nome de utilizador só pode conter letras minúsculas, números e underscore (_)'
      )
      .refine((val) => !/^_|_$/.test(val), {
        message: 'O nome de utilizador não pode começar nem terminar com underscore',
      })
      .refine((val) => !/__/.test(val), {
        message: 'O nome de utilizador não pode ter underscores consecutivos',
      })
      .transform((val) => val.toLowerCase()),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'As palavras-passe não coincidem',
    path: ['confirmPassword'],
  })

export type RegisterFormData = z.infer<typeof registerSchema>

// ─────────────────────────────────────────────────────────────────────────────
// Forgot password schema
// ─────────────────────────────────────────────────────────────────────────────
export const forgotPasswordSchema = z.object({
  email: z
    .string({ required_error: 'O email é obrigatório' })
    .min(1, 'O email é obrigatório')
    .email('Introduz um email válido'),
})

export type ForgotPasswordFormData = z.infer<typeof forgotPasswordSchema>

// ─────────────────────────────────────────────────────────────────────────────
// Reset password schema
// ─────────────────────────────────────────────────────────────────────────────
export const resetPasswordSchema = z
  .object({
    password: z
      .string({ required_error: 'A nova palavra-passe é obrigatória' })
      .min(8, 'A palavra-passe deve ter pelo menos 8 caracteres')
      .regex(/[A-Z]/, 'A palavra-passe deve conter pelo menos uma letra maiúscula')
      .regex(/[0-9]/, 'A palavra-passe deve conter pelo menos um número'),
    confirmPassword: z
      .string({ required_error: 'Confirma a tua nova palavra-passe' })
      .min(1, 'Confirma a tua nova palavra-passe'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'As palavras-passe não coincidem',
    path: ['confirmPassword'],
  })

export type ResetPasswordFormData = z.infer<typeof resetPasswordSchema>
