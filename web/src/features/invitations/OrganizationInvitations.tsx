import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { errorMessage, roleLabels, roles } from '../organizations/management'
import { cancelInvitation, fetchInvitations, sendInvitation } from './api'
import type { InvitationInput } from './api'
import { formatDateTime } from './format'

const invitationSchema = z.object({
  email: z.string().trim().email('Informe um e-mail válido.').max(255),
  role: z.enum(roles),
})

// Convidar por e-mail quem ainda não tem conta ou não está na lista de usuários. Só admin e super admin veem.
export default function OrganizationInvitations({ slug }: { slug: string }) {
  const cache = useQueryClient()
  const [notice, setNotice] = useState<string>()
  const key = ['organizations', slug, 'invitations']
  const { register, handleSubmit, reset, setError, formState: { errors } } = useForm<InvitationInput>({
    resolver: zodResolver(invitationSchema),
    defaultValues: { email: '', role: 'viewer' },
  })
  const invitations = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => fetchInvitations(slug, signal),
    retry: false,
  })
  // Depois de enviar ou cancelar, invalidamos a lista: o TanStack Query busca de novo e a tela mostra o estado do servidor.
  const send = useMutation({
    mutationFn: (values: InvitationInput) => sendInvitation(slug, values),
    onSuccess: async (invitation) => {
      reset({ email: '', role: invitation.role })
      setNotice('Convite enviado para ' + invitation.email + '.')
      await cache.invalidateQueries({ queryKey: key })
    },
    onError: (error) => {
      setNotice(undefined)
      // 422: a mensagem da API vai para o campo certo (ex.: "já é membro"); os demais erros ficam no topo do formulário.
      const emailError = errorMessage(error, 'email')
      const roleError = errorMessage(error, 'role')
      if (emailError) setError('email', { message: emailError })
      if (roleError) setError('role', { message: roleError })
      if (!emailError && !roleError) setError('root', { message: errorMessage(error) })
    },
  })
  const cancel = useMutation({
    mutationFn: (id: number) => cancelInvitation(slug, id),
    onSuccess: () => cache.invalidateQueries({ queryKey: key }),
  })

  return <section>
    <h3>Convites por e-mail</h3>
    <form noValidate onSubmit={handleSubmit((values) => send.mutate(values))}>
      <fieldset disabled={send.isPending}>
        <legend>Convidar pessoa</legend>
        <label>E-mail <input type="email" autoComplete="off" aria-invalid={Boolean(errors.email)} {...register('email')} /></label>
        {errors.email && <p role="alert">{errors.email.message}</p>}
        <label>Papel <select {...register('role')}>
          {roles.map((item) => <option key={item} value={item}>{roleLabels[item]}</option>)}
        </select></label>
        {errors.role && <p role="alert">{errors.role.message}</p>}
        <button>{send.isPending ? 'Enviando…' : 'Enviar convite'}</button>
      </fieldset>
      {errors.root && <p role="alert">{errors.root.message}</p>}
      {notice && <p role="status">{notice}</p>}
      <small>O convite vale por 7 dias e só pode ser usado uma vez. Enviar de novo para o mesmo e-mail invalida o link anterior.</small>
    </form>

    {invitations.isPending && <p role="status">Carregando convites…</p>}
    {invitations.isError && <p role="alert">{errorMessage(invitations.error)}</p>}
    {invitations.data && (invitations.data.length === 0
      ? <p>Nenhum convite pendente.</p>
      : <ul aria-label="Convites pendentes">{invitations.data.map((invitation) => (
        <li key={invitation.id}>
          <div>
            <strong>{invitation.email}</strong> · {roleLabels[invitation.role]}
            <small> · {invitation.expired ? 'Vencido em ' : 'Vale até '}{formatDateTime(invitation.expires_at)}</small>
          </div>
          <button type="button" disabled={cancel.isPending} onClick={() => {
            if (window.confirm('Cancelar o convite de ' + invitation.email + '? O link enviado deixa de funcionar.')) cancel.mutate(invitation.id)
          }}>Cancelar convite</button>
        </li>
      ))}</ul>)}
    {cancel.isError && <p role="alert">{errorMessage(cancel.error)}</p>}
  </section>
}
