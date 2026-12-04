import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import axios from 'axios'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { authPath, client, csrf, session } from './session'

const loginSchema = z.object({
  email: z.string().trim().email('Informe um e-mail válido.').max(255),
  password: z.string().min(1, 'Informe sua senha.'),
})
const registerSchema = loginSchema.extend({
  name: z.string().trim().min(1, 'Informe seu nome.').max(255),
  password: z.string().min(8, 'Use pelo menos 8 caracteres.').refine(
    (value) => new TextEncoder().encode(value).length <= 72 && !value.includes(String.fromCharCode(0)),
    'Use até 72 bytes e evite caracteres nulos.',
  ),
  password_confirmation: z.string(),
}).refine((data) => data.password === data.password_confirmation, {
  path: ['password_confirmation'],
  message: 'A confirmação da senha não confere.',
})

const formSchema = loginSchema.extend({
  name: z.string().optional(),
  password_confirmation: z.string().optional(),
})

const fields = [
  { name: 'name', label: 'Nome', type: 'text', autoComplete: 'name' },
  { name: 'email', label: 'E-mail', type: 'email', autoComplete: 'email' },
  { name: 'password', label: 'Senha', type: 'password', autoComplete: 'new-password' },
  { name: 'password_confirmation', label: 'Confirme a senha', type: 'password', autoComplete: 'new-password' },
] as const

export default function AuthForm({ signup, notice }: { signup: boolean; notice?: string }) {
  const navigate = useNavigate()
  const cache = useQueryClient()
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(formSchema.superRefine((values, context) => {
      if (!signup) return
      const result = registerSchema.safeParse({
        ...values,
        name: values.name ?? '',
        password_confirmation: values.password_confirmation ?? '',
      })
      if (!result.success) {
        for (const issue of result.error.issues) {
          context.addIssue({ code: 'custom', path: issue.path, message: issue.message })
        }
      }
    })),
  })
  const visibleFields = signup ? fields : fields.slice(1, 3)

  return (
    <>
      <h1>{signup ? 'Criar conta' : 'Entrar no Roteiro'}</h1>
      {notice && <p role="status">{notice}</p>}
      <form noValidate onSubmit={handleSubmit(async (values) => {
        try {
          await csrf()
          await client.post(authPath + (signup ? '/register' : '/login'), signup
            ? { ...values, name: values.name?.trim() }
            : { email: values.email, password: values.password })
          if (signup) {
            navigate('/login', { replace: true, state: { notice: 'Conta criada. Entre com seu e-mail e senha.' } })
            return
          }
          await cache.cancelQueries(session)
          await cache.invalidateQueries({ ...session, refetchType: 'none' })
          const user = await cache.fetchQuery(session)
          if (!user) {
            setError('root', { message: 'A sessão não foi iniciada. Tente entrar novamente.' })
            return
          }
          navigate('/painel', { replace: true })
        } catch (error) {
          if (axios.isAxiosError<{ errors?: Record<string, string[]> }>(error)) {
            if (error.response?.status === 422) {
              const validation = error.response.data.errors
              const invalidFields = visibleFields.filter(({ name }) => validation?.[name]?.[0])
              for (const { name } of invalidFields) {
                setError(name, { message: validation?.[name]?.[0] })
              }
              if (invalidFields.length) return
            }
            if (error.response?.status === 429) {
              setError('root', { message: 'Muitas tentativas. Aguarde um minuto e tente novamente.' })
              return
            }
          }
          setError('root', { message: 'Não foi possível concluir a solicitação. Tente novamente.' })
        }
      })}>
        {visibleFields.map(({ name, label, type, autoComplete }) => (
          <div key={name}>
            <label htmlFor={name}>{label}</label>
            <input id={name} type={type} autoComplete={signup || name !== 'password' ? autoComplete : 'current-password'}
              aria-invalid={Boolean(errors[name])} aria-describedby={errors[name] ? name + '-error' : undefined}
              {...register(name)} />
            {errors[name] && <p id={name + '-error'} role="alert">{errors[name]?.message}</p>}
          </div>
        ))}
        {errors.root && <p role="alert">{errors.root.message}</p>}
        <button disabled={isSubmitting}>{isSubmitting ? 'Aguarde…' : signup ? 'Criar conta' : 'Entrar'}</button>
      </form>
      <Link to={signup ? '/login' : '/cadastro'}>{signup ? 'Já tenho uma conta' : 'Criar conta'}</Link>
    </>
  )
}
