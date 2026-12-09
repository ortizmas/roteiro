import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import ActionIcon from '../../components/ActionIcon'
import IconButton from '../../components/IconButton'
import { RecordList, RecordRow } from '../../components/RecordList'
import SectionHeader from '../../components/SectionHeader'
import SelectField from '../../components/SelectField'
import TextField from '../../components/TextField'
import { errorMessage, roleLabels, roles } from '../organizations/management'
import { cancelInvitation, fetchInvitations, sendInvitation } from './api'
import type { InvitationInput } from './api'
import { invitationValidity } from './invitation'

const invitationSchema = z.object({
  email: z.string().trim().email('Informe um e-mail válido.').max(255),
  role: z.enum(roles),
})
const invitationsKey = (slug: string) => ['organizations', slug, 'invitations']

// Formulário de convite (USO-05). Fica aberto pela barra da área Membros.
export function InviteForm({ slug, onSent, onCancel }: { slug: string; onSent: (email: string) => void; onCancel: () => void }) {
  const cache = useQueryClient()
  const { register, handleSubmit, setError, formState: { errors } } = useForm<InvitationInput>({
    resolver: zodResolver(invitationSchema),
    defaultValues: { email: '', role: 'viewer' },
  })
  // Depois de enviar, invalidamos a lista: o TanStack Query busca de novo e a tela mostra o estado do servidor.
  const send = useMutation({
    mutationFn: (values: InvitationInput) => sendInvitation(slug, values),
    onSuccess: async (invitation) => {
      await cache.invalidateQueries({ queryKey: invitationsKey(slug) })
      onSent(invitation.email)
    },
    onError: (error) => {
      // 422: a mensagem da API vai para o campo certo (ex.: "já é membro"); os demais erros ficam no fim do formulário.
      const emailError = errorMessage(error, 'email')
      const roleError = errorMessage(error, 'role')
      if (emailError) setError('email', { message: emailError })
      if (roleError) setError('role', { message: roleError })
      if (!emailError && !roleError) setError('root', { message: errorMessage(error) })
    },
  })

  return <form className="ui-form-panel" noValidate onSubmit={handleSubmit((values) => send.mutate(values))}
    onKeyDown={(event) => { if (event.key === 'Escape') onCancel() }}>
    <fieldset disabled={send.isPending}>
      <legend>Convidar por e-mail</legend>
      <div className="ui-form-grid">
        <TextField label="E-mail" type="email" autoComplete="off" autoFocus error={errors.email?.message}
          hint="Vale por 7 dias e uma única vez. Reenviar invalida o link anterior." {...register('email')} />
        <SelectField label="Papel" error={errors.role?.message} {...register('role')}>
          {roles.map((item) => <option key={item} value={item}>{roleLabels[item]}</option>)}
        </SelectField>
      </div>
      {errors.root && <p role="alert" className="ui-notice">{errors.root.message}</p>}
      <div className="ui-form-actions">
        <button className="ui-primary">{send.isPending ? 'Enviando…' : 'Enviar convite'}</button>
        <button type="button" onClick={onCancel}>Cancelar</button>
      </div>
    </fieldset>
  </form>
}

// Convites ainda não aceitos. Só admin e super admin veem.
export default function OrganizationInvitations({ slug }: { slug: string }) {
  const cache = useQueryClient()
  const [canceling, setCanceling] = useState<number>()
  const [feedback, setFeedback] = useState('')
  const invitations = useQuery({
    queryKey: invitationsKey(slug),
    queryFn: ({ signal }) => fetchInvitations(slug, signal),
    retry: false,
  })
  const cancel = useMutation({
    mutationFn: (invitation: { id: number; email: string }) => cancelInvitation(slug, invitation.id),
    onSuccess: async (_, invitation) => {
      setCanceling(undefined)
      setFeedback(`Convite para ${invitation.email} cancelado.`)
      await cache.invalidateQueries({ queryKey: invitationsKey(slug) })
    },
  })

  return <section className="ui-section" aria-labelledby="invitations-title">
    <SectionHeader id="invitations-title" title="Convites pendentes" count={invitations.data?.length} />
    {feedback && <p role="status" className="ui-notice">{feedback}</p>}
    {cancel.isError && <p role="alert" className="ui-notice">{errorMessage(cancel.error)}</p>}
    {invitations.isPending && <p role="status" className="ui-muted">Carregando convites…</p>}
    {invitations.isError && <div role="alert" className="ui-notice">
      {errorMessage(invitations.error)}{' '}
      <button type="button" onClick={() => void invitations.refetch()}>Tentar novamente</button>
    </div>}
    {invitations.data?.length === 0 && <p className="ui-muted">Nenhum convite pendente. Use “Convidar por e-mail” para chamar quem ainda não tem conta.</p>}
    {invitations.data && invitations.data.length > 0 && <RecordList label="Convites pendentes">
      {invitations.data.map((invitation) => <RecordRow key={invitation.id}
        leading={<span className="ui-avatar" data-variant="icon"><ActionIcon name="mail" /></span>}
        title={invitation.email}
        detail={<span className="ui-meta">
          <span>{roleLabels[invitation.role]}</span>
          <span>{invitationValidity(invitation)}</span>
          {invitation.invited_by && <span>Convidado por {invitation.invited_by}</span>}
          {invitation.expired && <span className="ui-badge" data-tone="warning">Vencido</span>}
        </span>}
        actions={canceling === invitation.id
          ? <span className="ui-confirm" role="group" aria-label={'Cancelar convite para ' + invitation.email}
            onKeyDown={(event) => { if (event.key === 'Escape') setCanceling(undefined) }}>
            <span>O link deixa de funcionar.</span>
            <button type="button" className="ui-danger" disabled={cancel.isPending} onClick={() => cancel.mutate(invitation)}>
              {cancel.isPending ? 'Cancelando…' : 'Cancelar convite'}
            </button>
            <button type="button" autoFocus disabled={cancel.isPending} onClick={() => setCanceling(undefined)}>Manter</button>
          </span>
          : <IconButton icon="close" tone="danger" label={'Cancelar convite para ' + invitation.email} disabled={cancel.isPending}
            onClick={() => { setFeedback(''); cancel.reset(); setCanceling(invitation.id) }} />} />)}
    </RecordList>}
  </section>
}
