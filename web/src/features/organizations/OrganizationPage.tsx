import { useQuery } from '@tanstack/react-query'
import { useParams } from 'react-router-dom'
import { client, session, status } from '../auth/session'
import OrganizationPrograms from '../programs/OrganizationPrograms'
import OrganizationEditForm from './OrganizationEditForm'
import OrganizationMembers from './OrganizationMembers'
import OrganizationPeople from './OrganizationPeople'
import { organizationPath } from './management'
import type { Organization } from './organization'

export default function OrganizationPage() {
  const { slug } = useParams()
  const { data: user } = useQuery(session)
  const detail = useQuery({
    queryKey: ['organizations', slug],
    queryFn: async ({ signal }) => {
      const response = await client.get<{ data: Organization }>(
        organizationPath(slug ?? ''),
        { signal },
      )
      return response.data.data
    },
    retry: false,
    staleTime: 0,
    gcTime: 0,
  })

  if (detail.isPending) return <p role="status">Carregando instituição…</p>
  if (detail.isError) {
    const code = status(detail.error)
    if (code === 401) return <p role="alert">Sua sessão expirou. Recarregue a página para entrar novamente.</p>
    if (code === 403) return <p role="alert">Você não tem acesso a esta instituição.</p>
    if (code === 404) return <p role="alert">Instituição não encontrada.</p>

    return (
      <>
        <p role="alert">Não foi possível carregar a instituição.</p>
        <button onClick={() => void detail.refetch()}>Tentar novamente</button>
      </>
    )
  }

  const organization = detail.data
  const role = user?.organizations.find((item) => item.id === organization.id)?.role
  const canManage = user?.is_super_admin || (organization.active && role === 'admin')
  const canManagePeople = Boolean(canManage || (organization.active && role === 'editor'))

  return (
    <section>
      <h2>{detail.data.name}</h2>
      <p>{detail.data.active ? 'Instituição ativa' : 'Instituição suspensa'}</p>
      {canManage && (
        <>
          <OrganizationEditForm key={organization.slug} organization={organization} />
          <OrganizationMembers key={organization.slug} slug={organization.slug} />
        </>
      )}
      <OrganizationPrograms key={organization.slug} slug={organization.slug} canEdit={canManagePeople} canDelete={Boolean(canManage)} />
      <OrganizationPeople key={organization.slug} slug={organization.slug} canManage={canManagePeople} />
    </section>
  )
}
