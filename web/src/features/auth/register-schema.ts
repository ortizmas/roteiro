import { z } from 'zod'

export const registerSchema = z.object({
  name: z.string().trim().min(1, 'Informe seu nome.').max(255),
  email: z.string().trim().email('Informe um e-mail válido.').max(255),
  password: z.string().min(8, 'Use pelo menos 8 caracteres.').refine(
    (value) => new TextEncoder().encode(value).length <= 72 && !value.includes(String.fromCharCode(0)),
    'Use até 72 bytes e evite caracteres nulos.',
  ),
  password_confirmation: z.string(),
}).refine((data) => data.password === data.password_confirmation, {
  path: ['password_confirmation'],
  message: 'A confirmação da senha não confere.',
})
