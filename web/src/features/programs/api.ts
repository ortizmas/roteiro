import { write } from '../organizations/management'
import type { Program } from './program'

export type DuplicateProgramInput = { title: string; date: string; copy_people: boolean }

// POST .../programs/{id}/duplicate: a API copia blocos, itens e subitens e devolve o novo programa (sempre rascunho).
export async function duplicateProgram(programUrl: string, input: DuplicateProgramInput) {
  const response = await write('post', programUrl + '/duplicate', input)
  return (response.data as { data: Program }).data
}
