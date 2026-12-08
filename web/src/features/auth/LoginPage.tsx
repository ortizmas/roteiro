import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import AuthField from './AuthField'
import { setAuthFormErrors } from './form-errors'
import { authPath, client, csrf, returnPath, session } from './session'

const loginSchema = z.object({
  email: z.string().trim().email('Informe um e-mail válido.').max(255),
  password: z.string().min(1, 'Informe sua senha.'),
})

export default function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const notice = location.state?.notice
  const cache = useQueryClient()
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(loginSchema),
  })

  const submit = handleSubmit(async (values) => {
    try {
      await csrf()
      await client.post(authPath + '/login', values)
      await cache.cancelQueries(session)
      await cache.invalidateQueries({ ...session, refetchType: 'none' })
      const user = await cache.fetchQuery(session)
      if (!user) {
        setError('root', { message: 'A sessão não foi iniciada. Tente entrar novamente.' })
        return
      }
      navigate(returnPath(location.state), { replace: true })
    } catch (error) {
      setAuthFormErrors(error, ['email', 'password'], setError)
    }
  })

  return (
    <>
      <h1>Entrar no Roteiro</h1>
      {typeof notice === 'string' && <p role="status">{notice}</p>}
      <form noValidate onSubmit={submit}>
        <AuthField label="E-mail" field={register('email')} type="email" autoComplete="email" error={errors.email?.message} />
        <AuthField label="Senha" field={register('password')} type="password" autoComplete="current-password" error={errors.password?.message} />
        {errors.root && <p role="alert">{errors.root.message}</p>}
        <button disabled={isSubmitting}>{isSubmitting ? 'Aguarde…' : 'Entrar'}</button>
      </form>
      <Link to="/cadastro" state={location.state}>Criar conta</Link>
    </>
  )
}
