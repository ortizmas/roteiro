import { QueryClient, QueryClientProvider, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { BrowserRouter, Link, Navigate, Route, Outlet, Routes, useLocation, useMatch, useNavigate } from 'react-router-dom'
import { lazy, Suspense } from 'react'
import LoginPage from './features/auth/LoginPage'
import RegisterPage from './features/auth/RegisterPage'
import { authPath, client, csrf, returnPath, session, status } from './features/auth/session'
import InstitutionCard from './features/organizations/InstitutionCard'
import PageHeader from './components/PageHeader'
import WorkspaceNavigation from './components/WorkspaceNavigation'
import './workspace.css'

const OrganizationPage = lazy(() => import('./features/organizations/OrganizationPage'))
const AdminPage = lazy(() => import('./features/admin/AdminPage'))
const PublicProgramPage = lazy(() => import('./features/public/PublicProgramPage'))
const InvitationPage = lazy(() => import('./features/invitations/InvitationPage'))
const PresentationMode = lazy(() => import('./features/programs/PresentationMode'))
const queryClient = new QueryClient()

function GuestRoutes() {
  const { data } = useQuery(session)
  const location = useLocation()
  return data ? <Navigate to={returnPath(location.state)} replace /> : (
    <main className="auth-shell">
      <aside className="auth-brand-panel">
        <Link to="/login" className="workspace-brand"><span aria-hidden="true">R</span>Roteiro</Link>
        <div className="auth-brand-copy">
          <p>Programação institucional</p>
          <strong>Organize programas e equipes em um só lugar.</strong>
        </div>
      </aside>
      <div className="auth-main">
        <div className="auth-surface"><Outlet /></div>
      </div>
    </main>
  )
}

function Panel() {
  const navigate = useNavigate()
  // O "/*" faz a rota casar também com as páginas internas, como /o/:slug/programas/:id.
  const match = useMatch('/o/:slug/*')
  const { pathname } = useLocation()
  const cache = useQueryClient()
  const current = useQuery(session)
  const logout = useMutation({
    mutationFn: async () => {
      try {
        await csrf()
        await client.post(authPath + '/logout')
      } catch (error) {
        if (status(error) !== 401) throw error
      }
    },
    onSuccess: async () => {
      await cache.cancelQueries(session)
      cache.setQueryData(session.queryKey, null)
      cache.removeQueries({ queryKey: ['organizations'] })
      cache.removeQueries({ queryKey: ['admin'] })
      cache.removeQueries({ queryKey: ['program-people'] })
    },
  })

  if (current.isPending) return <p role="status">Verificando sessão…</p>
  if (current.isError) return (
    <>
      <p role="alert">Não foi possível verificar a sessão.</p>
      <button onClick={() => void current.refetch()}>Tentar novamente</button>
    </>
  )
  if (!current.data) return <Navigate to="/login" replace />

  const { organizations } = current.data
  const slug = match?.params.slug

  return (
    <main className="workspace">
      <header className="workspace-top">
        <Link to="/painel" className="workspace-brand"><span aria-hidden="true">R</span>Roteiro</Link>
        <div className="workspace-account">
          {organizations.length > 0 && <select aria-label="Trocar instituição" value={organizations.some((item) => item.slug === slug) ? slug : ''}
            onChange={(event) => navigate('/o/' + encodeURIComponent(event.target.value))}>
            <option value="" disabled>Trocar instituição</option>
            {organizations.map((item) => <option key={item.id} value={item.slug}>{item.name}</option>)}
          </select>}
          {current.data.is_super_admin && <Link to="/admin" className="workspace-admin-link">Painel global</Link>}
          <details className="workspace-profile">
            <summary aria-label="Menu da conta">
              <span className="workspace-avatar" aria-hidden="true">
                {current.data.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('') || 'R'}
              </span>
            </summary>
            <div className="workspace-profile-panel">
              <strong>{current.data.name}</strong>
              <small>{current.data.email}</small>
              <button disabled={logout.isPending} onClick={() => logout.mutate()}>Sair</button>
            </div>
          </details>
        </div>
      </header>
      {logout.isError && <p role="alert">Não foi possível sair. Tente novamente.</p>}
      {match ? <Outlet /> : (
        <div className="workspace-layout">
          <WorkspaceNavigation label="Navegação principal" sectionTitle="Área de trabalho" items={[
            { to: '/painel', label: 'Instituições', icon: 'institutions', current: pathname === '/painel' },
            ...(current.data.is_super_admin
              ? [{ to: '/admin', label: 'Painel global', icon: 'admin' as const, current: pathname === '/admin' }]
              : []),
          ]} />
          <div className="workspace-content">
            <Outlet />
          </div>
        </div>
      )}
    </main>
  )
}

function Institutions() {
  const { data } = useQuery(session)

  return <>
    <PageHeader title="Instituições" icon="institutions"
      description="Selecione uma instituição para acessar seus programas e sua equipe." />
    <section aria-label="Instituições vinculadas">
      {data?.organizations.length ? (
        <ul className="institution-grid">{data.organizations.map((item) => (
          <li key={item.id}><InstitutionCard organization={item} /></li>
        ))}</ul>
      ) : <p className="workspace-surface">Você não tem instituições vinculadas.</p>}
    </section>
  </>
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route element={<GuestRoutes />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/cadastro" element={<RegisterPage />} />
          </Route>
          <Route element={<Panel />}>
            <Route path="/admin" element={<Suspense fallback={<p role="status">Carregando painel global…</p>}><AdminPage /></Suspense>} />
            <Route path="/painel" element={<Institutions />} />
            <Route path="/o/:slug" element={<Suspense fallback={<p role="status">Carregando instituição…</p>}><OrganizationPage /></Suspense>} />
            {/* Página própria do programa: mesmo componente, que lê o :programId e mostra o detalhe. */}
            <Route path="/o/:slug/programas/:programId" element={<Suspense fallback={<p role="status">Carregando programa…</p>}><OrganizationPage /></Suspense>} />
            {/* Modo de apresentação: fica dentro do Panel (que confere a sessão) e cobre a tela inteira. */}
            <Route path="/o/:slug/programas/:programId/apresentar" element={<Suspense fallback={<p role="status">Carregando apresentação…</p>}><PresentationMode /></Suspense>} />
          </Route>
          {/* Fora do Panel: a página pública não verifica sessão nem redireciona para o login. */}
          <Route path="/convites/:token" element={<Suspense fallback={<p role="status">Carregando convite…</p>}><InvitationPage /></Suspense>} />
          <Route path="/p/:token" element={<Suspense fallback={<p role="status">Carregando programa…</p>}><PublicProgramPage /></Suspense>} />
          <Route path="*" element={<Navigate to="/painel" replace />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  )
}
