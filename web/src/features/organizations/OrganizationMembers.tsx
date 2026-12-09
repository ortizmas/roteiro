import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import ActionIcon from '../../components/ActionIcon'
import Avatar from '../../components/Avatar'
import EmptyState from '../../components/EmptyState'
import IconButton from '../../components/IconButton'
import Pagination from '../../components/Pagination'
import { RecordList, RecordRow } from '../../components/RecordList'
import SelectField from '../../components/SelectField'
import TextField from '../../components/TextField'
import { session } from '../auth/session'
import { InviteForm } from '../invitations/OrganizationInvitations'
import { useDebouncedValue } from '../songs/useDebouncedValue'
import { addMember, changeMemberRole, listCandidates, listMembers, membersKey, removeMember, type Member } from './api'
import { errorMessage, roleLabels, roles, type Role } from './management'
import { candidateLimit, membersCount } from './members'

// Só um formulário aberto por vez, logo abaixo da barra.
type Panel = 'invite' | 'link'

// Área "Membros" (só admin e super admin): segue o padrão da tela de referência Pessoas.
export default function OrganizationMembers({ slug }: { slug: string }) {
  const cache = useQueryClient()
  const { data: user } = useQuery(session)
  const [page, setPage] = useState(1)
  const [panel, setPanel] = useState<Panel>()
  // Papel escolhido no select e ainda não salvo, por membro.
  const [drafts, setDrafts] = useState<Record<number, Role>>({})
  const [removing, setRemoving] = useState<number>()
  const [feedback, setFeedback] = useState('')

  const members = useQuery({
    queryKey: [...membersKey(slug), 'list', page],
    queryFn: ({ signal }) => listMembers(slug, page, signal),
    placeholderData: keepPreviousData,
    retry: false,
  })

  // Mudar membros pode mudar o papel do próprio usuário, por isso a sessão também é recarregada.
  const refresh = () => Promise.all([cache.invalidateQueries({ queryKey: membersKey(slug) }), cache.invalidateQueries(session)])
  const discardDraft = (id: number) => setDrafts((current) => {
    const updated = { ...current }
    delete updated[id]
    return updated
  })

  const changeRole = useMutation({
    mutationFn: ({ member, role }: { member: Member; role: Role }) => changeMemberRole(slug, member.id, role),
    onSuccess: async (_, { member, role }) => {
      setFeedback(`Papel de ${member.name} alterado para ${roleLabels[role]}.`)
      discardDraft(member.id)
      await refresh()
    },
  })
  const remove = useMutation({
    mutationFn: (member: Member) => removeMember(slug, member.id),
    onSuccess: async (_, member) => {
      setFeedback(`Vínculo de ${member.name} removido.`)
      setRemoving(undefined)
      if (members.data?.data.length === 1) setPage(Math.max(1, page - 1))
      await refresh()
    },
  })

  function openPanel(next: Panel | undefined) {
    changeRole.reset()
    remove.reset()
    setFeedback('')
    setRemoving(undefined)
    setPanel(next)
  }
  function finish(message: string) {
    setPanel(undefined)
    setFeedback(message)
  }

  const busy = changeRole.isPending || remove.isPending
  const list = members.data?.data ?? []
  const actionError = changeRole.error ?? remove.error

  return <section className="members" aria-label="Membros">
    <div className="ui-toolbar">
      <p className="ui-toolbar-summary">{members.data ? membersCount(members.data.meta.total) : 'Equipe da instituição'}</p>
      <div className="ui-toolbar-actions">
        {panel !== 'link' && <button type="button" onClick={() => openPanel('link')}>Vincular usuário</button>}
        {panel !== 'invite' && <button type="button" className="ui-primary" onClick={() => openPanel('invite')}>
          <ActionIcon name="mail" /> Convidar por e-mail
        </button>}
      </div>
    </div>

    {panel === 'invite' && <InviteForm slug={slug} onCancel={() => openPanel(undefined)}
      onSent={(email) => finish(`Convite enviado para ${email}.`)} />}
    {panel === 'link' && <LinkUserForm slug={slug} onCancel={() => openPanel(undefined)}
      onLinked={(name) => finish(`${name} agora faz parte da equipe.`)} />}

    {feedback && <p role="status" className="ui-notice">{feedback}</p>}
    {actionError && <p role="alert" className="ui-notice">{errorMessage(actionError, 'role') ?? errorMessage(actionError)}</p>}

    {members.isPending && <>
      <p role="status" className="ui-visually-hidden">Carregando membros…</p>
      <ul className="record-list" aria-hidden="true">
        {[0, 1, 2].map((row) => <li key={row} className="record-row ui-skeleton-row">
          <span className="ui-avatar ui-skeleton" /><span className="ui-skeleton" />
        </li>)}
      </ul>
    </>}
    {members.isError && <div role="alert" className="ui-notice">
      {errorMessage(members.error)}{' '}
      <button type="button" onClick={() => void members.refetch()}>Tentar novamente</button>
    </div>}
    {members.data && list.length === 0 && <EmptyState icon="members" title="Nenhum membro nesta página" />}

    {list.length > 0 && <RecordList label="Membros">
      {list.map((member) => {
        const draft = drafts[member.id]
        const changed = draft !== undefined && draft !== member.role
        return <RecordRow key={member.id} leading={<Avatar name={member.name} />}
          title={<>{member.name}{member.id === user?.id && <span className="ui-badge">Você</span>}</>}
          detail={<span className="ui-meta">
            <a href={'mailto:' + member.email}><ActionIcon name="mail" size={14} /><span>{member.email}</span></a>
          </span>}
          actions={removing === member.id
            ? <span className="ui-confirm" role="group" aria-label={'Remover vínculo de ' + member.name}
              onKeyDown={(event) => { if (event.key === 'Escape') setRemoving(undefined) }}>
              <span>Remover da equipe?</span>
              <button type="button" className="ui-danger" disabled={busy} onClick={() => remove.mutate(member)}>
                {remove.isPending ? 'Removendo…' : 'Remover'}
              </button>
              <button type="button" autoFocus disabled={busy} onClick={() => setRemoving(undefined)}>Cancelar</button>
            </span>
            : <>
              {/* O papel muda no select, mas só é gravado em "Salvar": trocar de admin para leitor tem efeito imediato. */}
              <select className="ui-inline-select" aria-label={'Papel de ' + member.name} disabled={busy}
                value={draft ?? member.role} onChange={(event) => setDrafts({ ...drafts, [member.id]: event.target.value as Role })}>
                {roles.map((role) => <option key={role} value={role}>{roleLabels[role]}</option>)}
              </select>
              {changed && <>
                <button type="button" className="ui-primary ui-compact" disabled={busy}
                  onClick={() => { openPanel(undefined); changeRole.mutate({ member, role: draft }) }}>
                  {changeRole.isPending ? 'Salvando…' : 'Salvar'}
                </button>
                <IconButton icon="close" label={'Desfazer mudança de papel de ' + member.name} disabled={busy}
                  onClick={() => discardDraft(member.id)} />
              </>}
              {!changed && <IconButton icon="delete" tone="danger" label={'Remover vínculo de ' + member.name} disabled={busy}
                onClick={() => { openPanel(undefined); setRemoving(member.id) }} />}
            </>} />
      })}
    </RecordList>}

    {members.data && <Pagination label="Paginação de membros" page={page} lastPage={members.data.meta.last_page}
      disabled={busy} onChange={(next) => { openPanel(undefined); setPage(next) }} />}
  </section>
}

// Vincula quem já tem conta no Roteiro. Para quem não tem, o caminho é o convite por e-mail.
function LinkUserForm({ slug, onLinked, onCancel }: { slug: string; onLinked: (name: string) => void; onCancel: () => void }) {
  const cache = useQueryClient()
  const [search, setSearch] = useState('')
  const [userId, setUserId] = useState('')
  const [role, setRole] = useState<Role>('viewer')
  // Espera a pessoa parar de digitar antes de buscar, para não fazer uma requisição por letra.
  const term = useDebouncedValue(search.trim())

  const candidates = useQuery({
    queryKey: [...membersKey(slug), 'candidates', term],
    queryFn: ({ signal }) => listCandidates(slug, term, signal),
    retry: false,
  })
  const selected = candidates.data?.find((candidate) => String(candidate.id) === userId)
  const add = useMutation({
    mutationFn: (candidate: { id: number; name: string }) => addMember(slug, candidate.id, role),
    onSuccess: async (_, candidate) => {
      await Promise.all([cache.invalidateQueries({ queryKey: membersKey(slug) }), cache.invalidateQueries(session)])
      onLinked(candidate.name)
    },
  })

  const userHint = candidates.data?.length === candidateLimit ? `Mostrando os ${candidateLimit} primeiros. Refine a busca.` : undefined

  return <form className="ui-form-panel" onSubmit={(event) => { event.preventDefault(); if (selected) add.mutate(selected) }}
    onKeyDown={(event) => { if (event.key === 'Escape') onCancel() }}>
    <fieldset disabled={add.isPending}>
      <legend>Vincular usuário com conta</legend>
      <div className="ui-form-grid">
        <TextField label="Buscar por nome" type="search" maxLength={255} autoFocus autoComplete="off" value={search}
          onChange={(event) => { setSearch(event.target.value); setUserId('') }} />
        <SelectField label="Usuário" required value={userId} disabled={!candidates.data?.length}
          hint={userHint} error={errorMessage(add.error, 'user_id')} onChange={(event) => setUserId(event.target.value)}>
          <option value="" disabled>
            {candidates.isPending ? 'Carregando usuários…' : candidates.data?.length ? 'Selecione um usuário' : 'Nenhum usuário encontrado'}
          </option>
          {candidates.data?.map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.name}</option>)}
        </SelectField>
        <SelectField label="Papel" value={role} error={errorMessage(add.error, 'role')}
          onChange={(event) => setRole(event.target.value as Role)}>
          {roles.map((item) => <option key={item} value={item}>{roleLabels[item]}</option>)}
        </SelectField>
      </div>
      {candidates.isError && <div role="alert" className="ui-notice">
        {errorMessage(candidates.error)} <button type="button" onClick={() => void candidates.refetch()}>Tentar novamente</button>
      </div>}
      {add.isError && <p role="alert" className="ui-notice">{errorMessage(add.error)}</p>}
      <div className="ui-form-actions">
        <button className="ui-primary" disabled={!selected}>{add.isPending ? 'Vinculando…' : 'Vincular à equipe'}</button>
        <button type="button" onClick={onCancel}>Cancelar</button>
      </div>
    </fieldset>
  </form>
}
