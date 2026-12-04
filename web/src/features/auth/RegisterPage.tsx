import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import AuthField from './AuthField'
import { setAuthFormErrors } from './form-errors'
import { authPath, client, csrf } from './session'

const registerSchema = z.object({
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

export default function RegisterPage() {
  const navigate = useNavigate()
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(registerSchema),
  })

  const submit = handleSubmit(async (values) => {
    try {
      await csrf()
      await client.post(authPath + '/register', values)
      navigate('/login', { replace: true, state: { notice: 'Conta criada. Entre com seu e-mail e senha.' } })
    } catch (error) {
      setAuthFormErrors(error, ['name', 'email', 'password', 'password_confirmation'], setError)
    }
  })

  return (
    <>
      <h1>Criar conta</h1>
      <form noValidate onSubmit={submit}>
        <AuthField label="Nome" field={register('name')} autoComplete="name" error={errors.name?.message} />
        <AuthField label="E-mail" field={register('email')} type="email" autoComplete="email" error={errors.email?.message} />
        <AuthField label="Senha" field={register('password')} type="password" autoComplete="new-password" error={errors.password?.message} />
        <AuthField label="Confirme a senha" field={register('password_confirmation')} type="password" autoComplete="new-password"
          error={errors.password_confirmation?.message} />
        {errors.root && <p role="alert">{errors.root.message}</p>}
        <button disabled={isSubmitting}>{isSubmitting ? 'Aguarde…' : 'Criar conta'}</button>
      </form>
      <Link to="/login">Já tenho uma conta</Link>
    </>
  )
}
