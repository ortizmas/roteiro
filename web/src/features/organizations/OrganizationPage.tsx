import { useQuery } from '@tanstack/react-query'
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import type { NavIconName } from '../../components/NavIcon'
import PageHeader from '../../components/PageHeader'
import WorkspaceNavigation from '../../components/WorkspaceNavigation'
import { client, session, status } from '../auth/session'
import OrganizationPrograms from '../programs/OrganizationPrograms'
import ProgramPage from '../programs/ProgramPage'
import { programListPath, programPath } from '../programs/program'
import OrganizationInvitations from '../invitations/OrganizationInvitations'
import OrganizationSongs from '../songs/OrganizationSongs'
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
  // programId só existe na rota /o/:slug/programas/:programId (a página de um programa).
  const { slug, programId } = useParams()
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

  // Links antigos (?programa=12) continuam funcionando: redirecionamos para a URL nova.
  // "replace" troca a entrada do histórico, para o botão voltar não cair de novo no endereço antigo.
  const legacyProgramId = Number(params.get('programa'))
  if (slug && legacyProgramId) return <Navigate to={programPath(slug, legacyProgramId)} replace />
  // Um id que não é número (ex.: /programas/abc) volta para a lista.
  if (slug && programId !== undefined && !Number(programId)) return <Navigate to={programListPath(slug)} replace />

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
    { id: 'musicas', icon: 'music', title: 'Músicas', description: 'Biblioteca de músicas da instituição, sugerida ao montar os itens do programa.' },
    { id: 'pessoas', icon: 'people', title: 'Pessoas', description: 'Quem participa dos programas e como avisar cada pessoa.' },
    ...(canManage ? [
      { id: 'membros', icon: 'members', title: 'Membros', description: 'Quem acessa a instituição, com qual papel, e convites enviados.' },
      { id: 'configuracoes', icon: 'settings', title: 'Configurações', description: 'Atualize os dados da instituição.' },
    ] satisfies Area[] : []),
  ]
  // Na página de um programa, o item "Programas" do menu continua marcado.
  const page = (programId ? undefined : pages.find((entry) => entry.id === params.get('area'))) ?? pages[0]
  const listPath = programListPath(organization.slug)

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
          // Endereços completos: um "?area=..." solto seria resolvido a partir da URL atual,
          // que na página de um programa é /o/:slug/programas/:id.
          to: entry.id === 'programas' ? listPath : listPath + '?area=' + entry.id,
          label: entry.title,
          icon: entry.icon,
          current: page.id === entry.id,
        }))} />
      <section className="workspace-content" aria-labelledby="workspace-title">
        {programId ? (
          // key: trocar de programa (ex.: abrir a cópia duplicada) monta a página do zero.
          <ProgramPage key={organization.slug + ':' + programId} slug={organization.slug} programId={Number(programId)}
            organizationName={organization.name} canEdit={canManagePeople} canDelete={Boolean(canManage)} />
        ) : <>
        <PageHeader titleId="workspace-title" title={page.title} description={page.description} icon={page.icon}
          breadcrumb={[{ label: 'Instituições', to: '/painel' }, { label: organization.name }]} />
        <div className="workspace-surface" data-area={page.id}>
          {page.id === 'programas' && <OrganizationPrograms key={organization.slug} slug={organization.slug} canEdit={canManagePeople} />}
          {page.id === 'modelos' && <OrganizationTemplates key={organization.slug} slug={organization.slug} canManage={canManagePeople}
            onProgramCreated={(newProgramId) => navigate(programPath(organization.slug, newProgramId),
              { state: { feedback: 'Programa criado a partir do modelo.' } })} />}
          {page.id === 'musicas' && <OrganizationSongs key={organization.slug} slug={organization.slug} canManage={canManagePeople} />}
          {page.id === 'pessoas' && <OrganizationPeople key={organization.slug} slug={organization.slug} canManage={canManagePeople} />}
          {page.id === 'membros' && canManage && <>
            <OrganizationMembers key={organization.slug} slug={organization.slug} />
            <OrganizationInvitations key={organization.slug + '-convites'} slug={organization.slug} />
          </>}
          {page.id === 'configuracoes' && canManage && <OrganizationEditForm key={organization.slug} organization={organization} />}
        </div>
        </>}
      </section>
    </div>
  )
}
