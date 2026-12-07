export type Person = { id: number; name: string }
export type Item = {
  id: number; title: string; start_time: string | null; duration_minutes: number | null
  notes: string | null; status: string; people: Person[]; subitems?: Item[]
}
export type Section = { id: number; title: string; items: Item[] }
export type Program = {
  id: number; title: string; date: string; start_time: string | null; location: string | null
  status: string; sections: Section[]
}
export const programStatuses = { draft: 'Rascunho', published: 'Publicado' }
export const itemStatuses = { pending: 'Pendente', confirmed: 'Confirmado' }
