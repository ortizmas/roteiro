import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { client, session } from '../auth/session'
import { errorMessage, organizationPath, roleLabels, roles, write, type Role } from '../organizations/management'
import type { Organization } from '../organizations/organization'

export default function AdminUserEditor({ user, onClose }: {
  user: { id: number; name: string; email: string }; onClose: () => void
}) {
  const cache = useQueryClient()
  const [slug, setSlug] = useState('')
  const [role, setRole] = useState<Role>('viewer')
  const organizations = useQuery({
    queryKey: ['admin', 'organizations', 'options'],
    queryFn: async ({ signal }) => {
      const options: Organization[] = []
      for (let page = 1; ; page++) {
        const { data } = await client.get<{ data: Organization[]; meta: { last_page: number } }>(
          '/api/v1/admin/organizations', { params: { page }, signal },
        )
        options.push(...data.data)
        if (page >= data.meta.last_page) return options
      }
    },
    retry: false,
  })
  const save = useMutation({
    mutationFn: (data: { name: string; email: string }) => write('patch', '/api/v1/admin/users/' + user.id, data),
    onSuccess: async () => {
      await Promise.all([
        cache.invalidateQueries({ queryKey: ['admin', 'users'] }),
        cache.invalidateQueries({ queryKey: ['organizations'] }),
        cache.invalidateQueries(session),
      ])
    },
  })
  const link = useMutation({
    mutationFn: ({ institution, memberRole }: { institution: string; memberRole: Role }) =>
      write('post', organizationPath(institution) + '/members', { user_id: user.id, role: memberRole }),
    onSuccess: async (_, { institution }) => {
      setSlug('')
      await Promise.all([
        cache.invalidateQueries({ queryKey: ['organizations', institution, 'members'] }),
        cache.invalidateQueries(session),
      ])
    },
  })
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    save.mutate({ name: String(fields.get('name')), email: String(fields.get('email')) })
  }

  return <section>
    <h2>Editar usuário</h2>
    <form onSubmit={submit}>
      <fieldset className="admin-user-fields" disabled={save.isPending}>
        <legend>Dados da conta</legend>
        <label>Nome <input name="name" required maxLength={255} defaultValue={user.name} /></label>
        <label>E-mail <input name="email" type="email" required maxLength={255} defaultValue={user.email} /></label>
        {['name', 'email'].map((field) => errorMessage(save.error, field) &&
          <p key={field} role="alert">{errorMessage(save.error, field)}</p>)}
        {save.isError && <p role="alert">{errorMessage(save.error)}</p>}
        <button>Salvar usuário</button>
      </fieldset>
    </form>
    {save.isSuccess && <p role="status">Usuário atualizado.</p>}
    <form onSubmit={(event) => {
      event.preventDefault()
      if (slug) link.mutate({ institution: slug, memberRole: role })
    }}>
      <fieldset className="admin-user-fields" disabled={link.isPending || !organizations.data?.length}>
        <legend>Vincular a uma instituição</legend>
        <label>Instituição <select required value={slug} onChange={(event) => setSlug(event.target.value)}>
          <option value="">Selecione uma instituição</option>
          {organizations.data?.map((item) => <option value={item.slug} key={item.id}>{item.name} ({item.slug})</option>)}
        </select></label>
        <label>Papel <select value={role} onChange={(event) => setRole(event.target.value as Role)}>
          {roles.map((item) => <option key={item} value={item}>{roleLabels[item]}</option>)}
        </select></label>
        <button disabled={!slug}>Vincular usuário</button>
      </fieldset>
    </form>
    {organizations.isPending && <p role="status">Carregando instituições…</p>}
    {organizations.isError && <p role="alert">{errorMessage(organizations.error)}</p>}
    {organizations.data?.length === 0 && <p>Nenhuma instituição cadastrada.</p>}
    {link.isError && <p role="alert">{errorMessage(link.error, 'user_id') ?? errorMessage(link.error, 'role') ?? errorMessage(link.error)}</p>}
    {link.isSuccess && <p role="status">Vínculo criado.</p>}
    <button type="button" onClick={onClose}>Fechar edição</button>
  </section>
}
