import { QueryClient, QueryClientProvider, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import AuthForm from './features/auth/AuthForm'
import { authPath, client, csrf, session, status } from './features/auth/session'

const queryClient = new QueryClient()

function AuthPage({ signup }: { signup: boolean }) {
  const { data } = useQuery(session)
  const location = useLocation()
  return data ? <Navigate to="/painel" replace /> : <AuthForm signup={signup} notice={location.state?.notice} />
}

function Panel() {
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

  return (
    <>
      <h1>Olá, {current.data.name}</h1>
      <p>{current.data.email}</p>
      <button disabled={logout.isPending} onClick={() => logout.mutate()}>Sair</button>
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
            <Route path="/login" element={<AuthPage key="login" signup={false} />} />
            <Route path="/cadastro" element={<AuthPage key="cadastro" signup />} />
            <Route path="/painel" element={<Panel />} />
            <Route path="*" element={<Navigate to="/painel" replace />} />
          </Routes>
        </main>
      </BrowserRouter>
    </QueryClientProvider>
  )
}
