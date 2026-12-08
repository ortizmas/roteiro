import type { Section } from '../programs/program'

// Modelo da instituição: um programa sem data, guardado à parte (is_template na API).
export type ProgramTemplate = {
  id: number; title: string; start_time: string | null; location: string | null
  sections_count?: number; sections?: Section[]
}

// Modelo sugerido: estrutura pronta, igual para todas as instituições do mesmo tipo.
export type SuggestedTemplate = {
  key: string; title: string; description: string; start_time: string | null
  sections: { title: string; items: { title: string; duration_minutes?: number; subitems?: string[] }[] }[]
}

// Corpo usado para gerar um programa a partir de qualquer um dos dois tipos de modelo.
export type ApplyTemplateInput = { title: string; date: string }
