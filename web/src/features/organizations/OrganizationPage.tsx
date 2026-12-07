import { useQuery } from '@tanstack/react-query'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import WorkspaceNavigation from '../../components/WorkspaceNavigation'
import { client, session, status } from '../auth/session'
import OrganizationPrograms from '../programs/OrganizationPrograms'
import OrganizationEditForm from './OrganizationEditForm'
import OrganizationMembers from './OrganizationMembers'
import OrganizationPeople from './OrganizationPeople'
import { organizationPath } from './management'
import type { Organization } from './organization'

export default function OrganizationPage() {
  const { slug } = useParams()
  const [params] = useSearchParams()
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

  const pages = [
    { id: 'programas', title: 'Programas', description: 'Organize a programação, os blocos e os responsáveis.' },
    { id: 'pessoas', title: 'Pessoas', description: 'Consulte as pessoas cadastradas na instituição.' },
    ...(canManage ? [
      { id: 'membros', title: 'Membros', description: 'Gerencie os vínculos e papéis da equipe.' },
      { id: 'configuracoes', title: 'Configurações', description: 'Atualize os dados da instituição.' },
    ] : []),
  ]
  const page = pages.find((entry) => entry.id === params.get('area')) ?? pages[0]

  return (
    <div className="workspace-layout">
      <WorkspaceNavigation>
        <Link to="/painel" className="workspace-back">← Instituições</Link>
        <div className="workspace-institution">
          <span className="workspace-monogram" aria-hidden="true">{organization.name.slice(0, 2).toUpperCase()}</span>
          <div><strong>{organization.name}</strong><small>{organization.active ? 'Instituição ativa' : 'Instituição suspensa'}</small></div>
        </div>
        <nav aria-label="Áreas da instituição">
          <span className="workspace-nav-label">Navegação institucional</span>
          {pages.map((entry) => (
            <Link key={entry.id} to={entry.id === 'programas' ? '?' : '?area=' + entry.id}
              aria-current={page.id === entry.id ? 'page' : undefined}>
              <span className="workspace-nav-mark" data-section={entry.id} aria-hidden="true" />
              {entry.title}
            </Link>
          ))}
        </nav>
      </WorkspaceNavigation>
      <section className="workspace-content" aria-labelledby="workspace-title">
        <header className="workspace-heading">
          <div className="workspace-breadcrumb"><Link to="/painel">Instituições</Link><span aria-hidden="true">/</span>{organization.name}</div>
          <h1 id="workspace-title">{page.title}</h1>
          <p>{page.description}</p>
        </header>
        <div className="workspace-surface" data-area={page.id}>
          {page.id === 'programas' && <OrganizationPrograms key={organization.slug} slug={organization.slug} canEdit={canManagePeople} canDelete={Boolean(canManage)} />}
          {page.id === 'pessoas' && <OrganizationPeople key={organization.slug} slug={organization.slug} canManage={canManagePeople} />}
          {page.id === 'membros' && canManage && <OrganizationMembers key={organization.slug} slug={organization.slug} />}
          {page.id === 'configuracoes' && canManage && <OrganizationEditForm key={organization.slug} organization={organization} />}
        </div>
      </section>
    </div>
  )
}
