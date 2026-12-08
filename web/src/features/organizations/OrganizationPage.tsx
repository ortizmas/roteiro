import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import type { NavIconName } from '../../components/NavIcon'
import WorkspaceNavigation from '../../components/WorkspaceNavigation'
import { client, session, status } from '../auth/session'
import OrganizationPrograms from '../programs/OrganizationPrograms'
import OrganizationInvitations from '../invitations/OrganizationInvitations'
import OrganizationTemplates from '../templates/OrganizationTemplates'
import OrganizationEditForm from './OrganizationEditForm'
import OrganizationMembers from './OrganizationMembers'
import OrganizationPeople from './OrganizationPeople'
import { organizationPath } from './management'
import type { Organization } from './organization'

// Cada área da instituição vira um item do menu lateral.
interface Area {
  id: string
  icon: NavIconName
  title: string
  description: string
}

export default function OrganizationPage() {
  const { slug } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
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

  const pages: Area[] = [
    { id: 'programas', icon: 'programs', title: 'Programas', description: 'Organize a programação, os blocos e os responsáveis.' },
    { id: 'modelos', icon: 'templates', title: 'Modelos', description: 'Reaproveite estruturas de programa da instituição ou sugeridas.' },
    { id: 'pessoas', icon: 'people', title: 'Pessoas', description: 'Consulte as pessoas cadastradas na instituição.' },
    ...(canManage ? [
      { id: 'membros', icon: 'members', title: 'Membros', description: 'Gerencie os vínculos e papéis da equipe.' },
      { id: 'configuracoes', icon: 'settings', title: 'Configurações', description: 'Atualize os dados da instituição.' },
    ] satisfies Area[] : []),
  ]
  const page = pages.find((entry) => entry.id === params.get('area')) ?? pages[0]

  return (
    <div className="workspace-layout">
      <WorkspaceNavigation label="Áreas da instituição" sectionTitle="Navegação institucional"
        back={{ to: '/painel', label: 'Instituições' }}
        context={{
          title: organization.name,
          subtitle: organization.active ? 'Instituição ativa' : 'Instituição suspensa',
          monogram: organization.name.slice(0, 2).toUpperCase(),
        }}
        items={pages.map((entry) => ({
          to: entry.id === 'programas' ? '?' : '?area=' + entry.id,
          label: entry.title,
          icon: entry.icon,
          current: page.id === entry.id,
        }))} />
      <section className="workspace-content" aria-labelledby="workspace-title">
        <header className="workspace-heading">
          <div className="workspace-breadcrumb"><Link to="/painel">Instituições</Link><span aria-hidden="true">/</span>{organization.name}</div>
          <h1 id="workspace-title">{page.title}</h1>
          <p>{page.description}</p>
        </header>
        <div className="workspace-surface" data-area={page.id}>
          {page.id === 'programas' && <OrganizationPrograms key={organization.slug} slug={organization.slug} canEdit={canManagePeople} canDelete={Boolean(canManage)}
            initialProgramId={Number(params.get('programa')) || undefined} />}
          {page.id === 'modelos' && <OrganizationTemplates key={organization.slug} slug={organization.slug} canManage={canManagePeople}
            onProgramCreated={(programId) => navigate('?programa=' + programId)} />}
          {page.id === 'pessoas' && <OrganizationPeople key={organization.slug} slug={organization.slug} canManage={canManagePeople} />}
          {page.id === 'membros' && canManage && <>
            <OrganizationMembers key={organization.slug} slug={organization.slug} />
            <OrganizationInvitations key={organization.slug + '-convites'} slug={organization.slug} />
          </>}
          {page.id === 'configuracoes' && canManage && <OrganizationEditForm key={organization.slug} organization={organization} />}
        </div>
      </section>
    </div>
  )
}
