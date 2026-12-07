import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { client, session } from '../auth/session'
import { errorMessage, organizationPath, roleLabels, roles, write } from './management'
import type { Role } from './management'

interface Member {
  id: number
  name: string
  email: string
  role: Role
}

type Change =
  | { method: 'post'; userId: string; role: Role }
  | { method: 'patch'; userId: number; role: Role }
  | { method: 'delete'; userId: number }

export default function OrganizationMembers({ slug }: { slug: string }) {
  const cache = useQueryClient()
  const [page, setPage] = useState(1)
  const [userId, setUserId] = useState('')
  const [search, setSearch] = useState('')
  const [role, setRole] = useState<Role>('viewer')
  const [drafts, setDrafts] = useState<Record<number, Role>>({})
  const [confirmRemoval, setConfirmRemoval] = useState<number>()
  const url = organizationPath(slug) + '/members'
  const key = ['organizations', slug, 'members']
  const members = useQuery({
    queryKey: [...key, page],
    queryFn: async ({ signal }) => {
      const { data } = await client.get<{ data: Member[]; meta: { last_page: number } }>(url, { signal, params: { page } })
      return data
    },
    retry: false,
    gcTime: 0,
  })
  const candidates = useQuery({
    queryKey: [...key, 'candidates', search],
    queryFn: async ({ signal }) => {
      const { data } = await client.get<{ data: Pick<Member, 'id' | 'name'>[] }>(url + '/candidates', {
        signal, params: { search },
      })
      return data.data
    },
    retry: false,
    gcTime: 0,
  })
  const change = useMutation({
    mutationFn: (operation: Change) => {
      if (operation.method === 'post') return write('post', url, { user_id: operation.userId, role: operation.role })
      const memberUrl = url + '/' + operation.userId
      return write(operation.method, memberUrl, operation.method === 'patch' ? { role: operation.role } : undefined)
    },
    onSuccess: async (_, operation) => {
      setConfirmRemoval(undefined)
      if (operation.method === 'post') setUserId('')
      else {
        setDrafts((current) => {
          const updated = { ...current }
          delete updated[operation.userId]
          return updated
        })
      }
      if (operation.method === 'delete' && members.data?.data.length === 1) setPage(Math.max(1, page - 1))
      await Promise.all([cache.invalidateQueries({ queryKey: key }), cache.invalidateQueries(session)])
    },
  })

  return (
    <section>
      <h3>Membros</h3>
      <form onSubmit={(event) => {
        event.preventDefault()
        change.mutate({ method: 'post', userId, role })
      }}>
        <fieldset disabled={change.isPending}>
          <legend>Vincular usuário</legend>
          <label>Buscar por nome <input type="search" maxLength={255} value={search} onChange={(event) => {
            setSearch(event.target.value)
            setUserId('')
          }} /></label>
          <label>Usuário <select required value={userId} disabled={!candidates.data?.length} onChange={(event) => setUserId(event.target.value)}>
            <option value="" disabled>
              {candidates.isPending ? 'Carregando usuários…' : candidates.data?.length ? 'Selecione um usuário' : 'Nenhum usuário disponível'}
            </option>
            {candidates.data?.map((candidate) => (
              <option key={candidate.id} value={candidate.id}>{candidate.name} · ID {candidate.id}</option>
            ))}
          </select></label>
          {candidates.isError && <p role="alert">{errorMessage(candidates.error)} <button type="button" onClick={() => void candidates.refetch()}>Tentar novamente</button></p>}
          {candidates.data?.length === 25 && <small>Até 25 resultados. Use a busca para encontrar outros usuários.</small>}
          {change.variables?.method === 'post' && errorMessage(change.error, 'user_id') && (
            <p role="alert">{errorMessage(change.error, 'user_id')}</p>
          )}
          <label>Papel <select value={role} onChange={(event) => setRole(event.target.value as Role)}>
            {roles.map((item) => <option key={item} value={item}>{roleLabels[item]}</option>)}
          </select></label>
          <button disabled={!candidates.data?.some((candidate) => String(candidate.id) === userId)}>Adicionar membro</button>
        </fieldset>
      </form>
      {change.isError && <p role="alert">{errorMessage(change.error, 'role') ?? errorMessage(change.error)}</p>}
      {change.isSuccess && <p role="status">Membros atualizados.</p>}
      {members.isPending && <p role="status">Carregando membros…</p>}
      {members.isError && <p role="alert">{errorMessage(members.error)}</p>}
      {members.isSuccess && (
        <>
          {members.data.data.length === 0 && <p>Nenhum membro nesta página.</p>}
          <ul>
            {members.data.data.map((member) => (
              <li key={member.id}>
                <div><strong>{member.name}</strong> ({member.email})</div>
                <div className="member-role-actions">
                  <select aria-label={`Papel de ${member.name}`} disabled={change.isPending} value={drafts[member.id] ?? member.role}
                      onChange={(event) => setDrafts({ ...drafts, [member.id]: event.target.value as Role })}>
                      {roles.map((item) => <option key={item} value={item}>{roleLabels[item]}</option>)}
                    </select>
                  <button disabled={change.isPending || !drafts[member.id] || drafts[member.id] === member.role}
                    onClick={() => change.mutate({ method: 'patch', userId: member.id, role: drafts[member.id] })}>Salvar papel</button>{' '}
                  {confirmRemoval === member.id ? (
                    <>
                      <button disabled={change.isPending} onClick={() => change.mutate({ method: 'delete', userId: member.id })}>Confirmar remoção</button>{' '}
                      <button disabled={change.isPending} onClick={() => setConfirmRemoval(undefined)}>Cancelar</button>
                    </>
                  ) : <button disabled={change.isPending} onClick={() => setConfirmRemoval(member.id)}>Remover vínculo</button>}
                </div>
              </li>
            ))}
          </ul>
          {members.data.meta.last_page > 1 && (
            <nav aria-label="Paginação de membros">
              <button disabled={page <= 1 || change.isPending} onClick={() => setPage(page - 1)}>Anterior</button>
              {' '}Página {page} de {members.data.meta.last_page}{' '}
              <button disabled={page >= members.data.meta.last_page || change.isPending} onClick={() => setPage(page + 1)}>Próxima</button>
            </nav>
          )}
        </>
      )}
    </section>
  )
}
