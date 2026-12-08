import { queryOptions } from '@tanstack/react-query'
import axios from 'axios'
import type { Organization } from '../organizations/organization'

export const client = axios.create({
  withCredentials: true,
  withXSRFToken: true,
  headers: { Accept: 'application/json' },
})

export const authPath = '/api/v1/auth'
export const csrf = () => client.get('/sanctum/csrf-cookie')
// Página para onde voltar depois do login (ex.: o link de um convite). Só aceita caminhos internos:
// "//site.com" ou "https://..." viraria um redirecionamento para fora do Roteiro.
export function returnPath(state: unknown) {
  const from = (state as { from?: unknown } | null)?.from
  return typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') ? from : '/painel'
}

export const status = (error: unknown) => axios.isAxiosError(error) ? error.response?.status : undefined

interface User {
  id: number
  name: string
  email: string
  is_super_admin: boolean
  organizations: (Organization & { role: 'admin' | 'editor' | 'viewer' })[]
}

export const session = queryOptions({
  queryKey: ['auth', 'me'],
  queryFn: async ({ signal }): Promise<User | null> => {
    try {
      const response = await client.get<{ data: User }>(authPath + '/me', { signal })
      return response.data.data
    } catch (error) {
      if (status(error) === 401) return null
      throw error
    }
  },
  retry: false,
  refetchInterval: 60_000,
})
