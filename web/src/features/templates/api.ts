import { client } from '../auth/session'
import { organizationPath, write } from '../organizations/management'
import type { Program } from '../programs/program'
import type { ApplyTemplateInput, ProgramTemplate, SuggestedTemplate } from './template'

// Todas as chamadas HTTP de modelos ficam aqui; os componentes só chamam estas funções.
const templatesPath = (slug: string) => organizationPath(slug) + '/templates'

export async function listTemplates(slug: string, signal?: AbortSignal) {
  return (await client.get<{ data: ProgramTemplate[] }>(templatesPath(slug), { signal })).data.data
}

export async function getTemplate(slug: string, id: number, signal?: AbortSignal) {
  return (await client.get<{ data: ProgramTemplate }>(templatesPath(slug) + '/' + id, { signal })).data.data
}

export async function listSuggestedTemplates(slug: string, signal?: AbortSignal) {
  return (await client.get<{ data: SuggestedTemplate[] }>(templatesPath(slug) + '/suggested', { signal })).data.data
}

// POST .../templates: a API copia a estrutura do programa (sem data e sem responsáveis).
export async function saveProgramAsTemplate(slug: string, programId: number) {
  const response = await write('post', templatesPath(slug), { program_id: programId })
  return (response.data as { data: ProgramTemplate }).data
}

export async function deleteTemplate(slug: string, id: number) {
  await write('delete', templatesPath(slug) + '/' + id)
}

// Gera um programa novo e independente (rascunho). `source` diz de onde vem a estrutura.
export async function applyTemplate(slug: string, source: { templateId: number } | { suggestedKey: string }, input: ApplyTemplateInput) {
  const path = 'templateId' in source
    ? templatesPath(slug) + '/' + source.templateId + '/apply'
    : templatesPath(slug) + '/suggested/' + encodeURIComponent(source.suggestedKey) + '/apply'
  const response = await write('post', path, input)
  return (response.data as { data: Program }).data
}
