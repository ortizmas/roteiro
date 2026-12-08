import { client } from '../auth/session'

// Formato devolvido por GET /api/v1/public/programs/{token}: só o que aparece no programa impresso.
export type PublicItem = {
  id: number; title: string; start_time: string | null; duration_minutes: number | null
  notes: string | null; people: string[]; subitems: PublicItem[]
}
export type PublicProgram = {
  title: string; date: string; start_time: string | null; location: string | null
  organization: { name: string }
  sections: { id: number; title: string; items: PublicItem[] }[]
}

export async function fetchPublicProgram(token: string, signal: AbortSignal) {
  const response = await client.get<{ data: PublicProgram }>('/api/v1/public/programs/' + encodeURIComponent(token), { signal })
  return response.data.data
}
