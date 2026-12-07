import axios from 'axios'
import { client, csrf } from '../auth/session'

export const organizationPath = (slug: string) => '/api/v1/organizations/' + encodeURIComponent(slug)
export const roles = ['admin', 'editor', 'viewer'] as const
export type Role = (typeof roles)[number]
export const roleLabels: Record<Role, string> = { admin: 'Administrador', editor: 'Editor', viewer: 'Leitor' }

export async function write(method: 'put' | 'post' | 'patch' | 'delete', url: string, data?: unknown) {
  await csrf()
  return client.request({ method, url, data })
}

export function errorMessage(error: unknown, field?: string) {
  if (axios.isAxiosError<{ message?: string; errors?: Record<string, string[]> }>(error)) {
    const response = error.response
    if (field) return response?.data.errors?.[field]?.[0]
    if (response?.status === 401) return 'Sua sessão expirou. Entre novamente.'
    if (response?.status === 403) return 'Você não tem permissão para esta ação.'
    if (response?.status === 404) return 'O registro não foi encontrado.'
    if (response?.status === 409 || response?.status === 419) return response.data.message
    if (response?.status === 422) return 'Confira os campos informados.'
  }

  return field ? undefined : 'Não foi possível concluir a solicitação. Tente novamente.'
}
