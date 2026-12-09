import { client } from '../auth/session'
import { organizationPath, write, type Role } from './management'
import { toPersonBody, type PeoplePage, type Person, type PersonFields } from './people'

// Chamadas HTTP das áreas Pessoas e Membros; os componentes só chamam estas funções.

// ---------- Pessoas ----------
const peoplePath = (slug: string) => organizationPath(slug) + '/people'

// Chave base do cache, dentro de ['organizations', slug] (o logout já limpa tudo).
export const peopleKey = (slug: string) => ['organizations', slug, 'people']

export async function listPeople(slug: string, page: number, signal?: AbortSignal) {
  return (await client.get<PeoplePage>(peoplePath(slug), { params: { page }, signal })).data
}

export async function savePerson(slug: string, fields: PersonFields, id?: number) {
  const response = id === undefined
    ? await write('post', peoplePath(slug), toPersonBody(fields))
    : await write('put', peoplePath(slug) + '/' + id, toPersonBody(fields))
  return (response.data as { data: Person }).data
}

export async function deletePerson(slug: string, id: number) {
  await write('delete', peoplePath(slug) + '/' + id)
}

// ---------- Membros ----------
export type Member = { id: number; name: string; email: string; role: Role }
export type MembersPage = { data: Member[]; meta: { current_page: number; last_page: number; total: number } }
export type Candidate = Pick<Member, 'id' | 'name'>

const membersPath = (slug: string) => organizationPath(slug) + '/members'

export const membersKey = (slug: string) => ['organizations', slug, 'members']

export async function listMembers(slug: string, page: number, signal?: AbortSignal) {
  return (await client.get<MembersPage>(membersPath(slug), { params: { page }, signal })).data
}

// Usuários do sistema que ainda não são membros (no máximo 25 por busca).
export async function listCandidates(slug: string, search: string, signal?: AbortSignal) {
  return (await client.get<{ data: Candidate[] }>(membersPath(slug) + '/candidates', { params: { search }, signal })).data.data
}

export async function addMember(slug: string, userId: number, role: Role) {
  await write('post', membersPath(slug), { user_id: userId, role })
}

export async function changeMemberRole(slug: string, userId: number, role: Role) {
  await write('patch', membersPath(slug) + '/' + userId, { role })
}

export async function removeMember(slug: string, userId: number) {
  await write('delete', membersPath(slug) + '/' + userId)
}
