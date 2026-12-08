import { client } from '../auth/session'
import { organizationPath, write } from '../organizations/management'
import type { Song, SongFields, SongPage } from './song'

// Todas as chamadas HTTP da biblioteca de músicas ficam aqui; os componentes só chamam estas funções.
const songsPath = (slug: string) => organizationPath(slug) + '/songs'

// Chave base do cache. Fica dentro de ['organizations', slug], que o logout já limpa.
export const songsKey = (slug: string) => ['organizations', slug, 'songs']

export async function listSongs(slug: string, params: { page?: number; search?: string; per_page?: number }, signal?: AbortSignal) {
  return (await client.get<SongPage>(songsPath(slug), { params, signal })).data
}

// Campo vazio no formulário vira null na API (o título é obrigatório e nunca fica vazio).
const toBody = (fields: SongFields) => ({
  title: fields.title.trim(),
  artist: fields.artist.trim() || null,
  key: fields.key.trim() || null,
  link: fields.link.trim() || null,
})

export async function saveSong(slug: string, fields: SongFields, id?: number) {
  const response = id === undefined
    ? await write('post', songsPath(slug), toBody(fields))
    : await write('put', songsPath(slug) + '/' + id, toBody(fields))
  return (response.data as { data: Song }).data
}

export async function deleteSong(slug: string, id: number) {
  await write('delete', songsPath(slug) + '/' + id)
}
