import { QueryClient, QueryClientProvider, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { BrowserRouter, Link, Navigate, Route, Outlet, Routes, useMatch, useNavigate } from 'react-router-dom'
import AdminPage from './features/admin/AdminPage'
import LoginPage from './features/auth/LoginPage'
import RegisterPage from './features/auth/RegisterPage'
import { authPath, client, csrf, session, status } from './features/auth/session'
import OrganizationPage from './features/organizations/OrganizationPage'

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

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <main>
          <Routes>
            <Route element={<GuestRoutes />}>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/cadastro" element={<RegisterPage />} />
            </Route>
            <Route element={<Panel />}>
              <Route path="/admin" element={<AdminPage />} />
              <Route path="/painel" element={null} />
              <Route path="/o/:slug" element={<OrganizationPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/painel" replace />} />
          </Routes>
        </main>
      </BrowserRouter>
    </QueryClientProvider>
  )
}
