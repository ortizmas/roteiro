import { RecordList, RecordRow } from '../../components/RecordList'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, Navigate } from 'react-router-dom'
import { client, session } from '../auth/session'
import { errorMessage, write } from '../organizations/management'
import type { Organization } from '../organizations/organization'

type OrganizationFields = Pick<Organization, 'name' | 'slug' | 'type'>
type User = { id: number; name: string; email: string; is_super_admin: boolean }
type Page<T> = { data: T[]; meta: { last_page: number } }

const adminPath = '/api/v1/admin'

function Pagination({ page, last, setPage }: { page: number; last: number; setPage: (page: number) => void }) {
  if (last <= 1) return null

  return (
    <p>
      <button disabled={page === 1} onClick={() => setPage(page - 1)}>Anterior</button>
      {' '}Página {page} de {last}{' '}
      <button disabled={page >= last} onClick={() => setPage(page + 1)}>Próxima</button>
    </p>
  )
}

function AdminOrganizations() {
  const cache = useQueryClient()
  const [page, setPage] = useState(1)
  const { register, handleSubmit, reset } = useForm<OrganizationFields>({ defaultValues: { type: 'other' } })
  const url = adminPath + '/organizations'
  const organizations = useQuery({
    queryKey: ['admin', 'organizations', page],
    queryFn: async ({ signal }) => (await client.get<Page<Organization>>(url, { signal, params: { page } })).data,
    retry: false,
  })
  const refresh = () => cache.invalidateQueries({ queryKey: ['admin', 'organizations'] })
  const create = useMutation({
    mutationFn: (values: OrganizationFields) => write('post', url, values),
    onSuccess: async () => {
      reset()
      await refresh()
    },
  })
  const suspend = useMutation({
    mutationFn: (organization: Organization) => write(
      'patch', url + '/' + encodeURIComponent(organization.slug) + '/suspend', { active: !organization.active },
    ),
    onSuccess: async (_, organization) => {
      await Promise.all([
        refresh(),
        cache.invalidateQueries({ queryKey: ['organizations', organization.slug] }),
        cache.invalidateQueries(session),
      ])
    },
  })

  return (
    <section>
      <h3>Instituições</h3>
      <form onSubmit={handleSubmit((values) => create.mutate(values))}>
        <fieldset className="admin-create-fields" disabled={create.isPending}>
          <legend>Criar instituição</legend>
          <label>Nome <input required maxLength={255} {...register('name')} /></label>
          {errorMessage(create.error, 'name') && <p role="alert">{errorMessage(create.error, 'name')}</p>}
          <label>Slug <input required maxLength={255} {...register('slug')} /></label>
          {errorMessage(create.error, 'slug') && <p role="alert">{errorMessage(create.error, 'slug')}</p>}
          <label>Tipo <select {...register('type')}>
            <option value="church">Igreja</option>
            <option value="company">Empresa</option>
            <option value="wedding">Casamento</option>
            <option value="other">Outro</option>
          </select></label>
          {errorMessage(create.error, 'type') && <p role="alert">{errorMessage(create.error, 'type')}</p>}
          <button>Criar instituição</button>
        </fieldset>
      </form>
      {create.isError && <p role="alert">{errorMessage(create.error)}</p>}
      {create.isSuccess && <p role="status">Instituição criada.</p>}
      {suspend.isError && <p role="alert">{errorMessage(suspend.error)}</p>}
      {organizations.isPending && <p role="status">Carregando instituições…</p>}
      {organizations.isError && <p role="alert">{errorMessage(organizations.error)}</p>}
      {organizations.data && (
        <>
          {organizations.data.data.length === 0 && <p>Nenhuma instituição cadastrada.</p>}
          <RecordList>
            {organizations.data.data.map((organization) => (
              <RecordRow key={organization.id}
                title={<Link to={'/o/' + encodeURIComponent(organization.slug)}>{organization.name}</Link>}
                detail={organization.slug}
                actions={<>
                  <span className="ui-badge" data-tone={organization.active ? 'success' : 'neutral'}>
                    {organization.active ? 'Ativa' : 'Suspensa'}
                  </span>
                  <button disabled={suspend.isPending} onClick={() => suspend.mutate(organization)}>
                    {organization.active ? 'Suspender' : 'Reativar'}
                  </button>
                </>} />
            ))}
          </RecordList>
          <Pagination page={page} last={organizations.data.meta.last_page} setPage={setPage} />
        </>
      )}
    </section>
  )
}

function AdminUsers() {
  const [page, setPage] = useState(1)
  const users = useQuery({
    queryKey: ['admin', 'users', page],
    queryFn: async ({ signal }) => (await client.get<Page<User>>(adminPath + '/users', { signal, params: { page } })).data,
    retry: false,
  })

  return (
    <section>
      <h3>Usuários</h3>
      {users.isPending && <p role="status">Carregando usuários…</p>}
      {users.isError && <p role="alert">{errorMessage(users.error)}</p>}
      {users.data && (
        <>
          {users.data.data.length === 0 && <p>Nenhum usuário cadastrado.</p>}
          <RecordList>
            {users.data.data.map((user) => (
              <RecordRow key={user.id} title={user.name} detail={user.email}
                actions={user.is_super_admin && <span className="ui-badge">Super admin</span>} />
            ))}
          </RecordList>
          <Pagination page={page} last={users.data.meta.last_page} setPage={setPage} />
        </>
      )}
    </section>
  )
}

export default function AdminPage() {
  const { data: user } = useQuery(session)
  if (!user?.is_super_admin) return <Navigate to="/painel" replace />

  return (
    <section>
      <header className="workspace-heading"><h1>Painel global</h1></header>
      <div className="workspace-surface admin-surface"><AdminOrganizations /></div>
      <div className="workspace-surface admin-surface"><AdminUsers /></div>
    </section>
  )
}
