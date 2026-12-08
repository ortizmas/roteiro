import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { registerSchema } from './register-schema'
import AuthField from './AuthField'
import { setAuthFormErrors } from './form-errors'
import { authPath, client, csrf } from './session'

export default function RegisterPage() {
  const navigate = useNavigate()
  // Repassamos o destino (ex.: o convite) para o login devolver a pessoa ao lugar certo.
  const from = useLocation().state?.from
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(registerSchema),
  })

  const submit = handleSubmit(async (values) => {
    try {
      await csrf()
      await client.post(authPath + '/register', values)
      navigate('/login', { replace: true, state: { notice: 'Conta criada. Entre com seu e-mail e senha.', from } })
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
      <Link to="/login" state={{ from }}>Já tenho uma conta</Link>
    </>
  )
}
