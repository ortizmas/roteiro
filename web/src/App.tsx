import { QueryClient, QueryClientProvider, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { BrowserRouter, Link, Navigate, Route, Outlet, Routes, useMatch, useNavigate, useLocation } from 'react-router-dom'
import { lazy, Suspense } from 'react'
import LoginPage from './features/auth/LoginPage'
import RegisterPage from './features/auth/RegisterPage'
import { authPath, client, csrf, session, status } from './features/auth/session'
import './workspace.css'
import OrganizationPage from './features/organizations/OrganizationPage'

const AdminPage = lazy(() => import('./features/admin/AdminPage'))
const queryClient = new QueryClient()

function GuestRoutes() {
  const { data } = useQuery(session)
  return data ? <Navigate to="/painel" replace /> : <Outlet />
}

function Panel() {
  const navigate = useNavigate()
  const match = useMatch('/o/:slug')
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

  if (match) return (
    <main className="workspace">
      <header className="workspace-top">
        <Link to="/painel" className="workspace-brand"><span aria-hidden="true">R</span>Roteiro</Link>
        <div className="workspace-account">
          {organizations.length > 0 && <select aria-label="Trocar instituição" value={organizations.some((item) => item.slug === slug) ? slug : ''}
            onChange={(event) => navigate('/o/' + encodeURIComponent(event.target.value))}>
            <option value="" disabled>Trocar instituição</option>
            {organizations.map((item) => <option key={item.id} value={item.slug}>{item.name}</option>)}
          </select>}
          {current.data.is_super_admin && <Link to="/admin">Painel global</Link>}
          <span className="workspace-user" title={current.data.email}>{current.data.name}</span>
          <button disabled={logout.isPending} onClick={() => logout.mutate()}>Sair</button>
        </div>
      </header>
      {logout.isError && <p role="alert">Não foi possível sair. Tente novamente.</p>}
      <Outlet />
    </main>
  )

  return (
    <>
      <h1>Olá, {current.data.name}</h1>
      <p>{current.data.email}</p>
      <button disabled={logout.isPending} onClick={() => logout.mutate()}>Sair</button>
      {organizations.length > 0 ? (
        <p>
          <label htmlFor="organization">Instituição</label>{' '}
          <select
            id="organization"
            value={organizations.some((organization) => organization.slug === slug) ? slug : ''}
            onChange={(event) => navigate('/o/' + encodeURIComponent(event.target.value))}
          >
            <option value="" disabled>Selecione uma instituição</option>
            {organizations.map((organization) => (
              <option key={organization.id} value={organization.slug}>{organization.name}</option>
            ))}
          </select>
        </p>
      ) : <p>Você não tem instituições vinculadas.</p>}
      {current.data.is_super_admin && <p><Link to="/admin">Painel global</Link></p>}
      <Outlet />
      {logout.isError && <p role="alert">Não foi possível sair. Tente novamente.</p>}
    </>
  )
}

function RouteFrame({ children }: { children: React.ReactNode }) {
  const { pathname } = useLocation()
  return /^\/o\/[^/]+\/?$/.test(pathname) ? children : <main>{children}</main>
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <RouteFrame>
          <Routes>
            <Route element={<GuestRoutes />}>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/cadastro" element={<RegisterPage />} />
            </Route>
            <Route element={<Panel />}>
              <Route path="/admin" element={<Suspense fallback={<p role="status">Carregando painel global…</p>}><AdminPage /></Suspense>} />
              <Route path="/painel" element={null} />
              <Route path="/o/:slug" element={<OrganizationPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/painel" replace />} />
          </Routes>
        </RouteFrame>
      </BrowserRouter>
    </QueryClientProvider>
  )
}
