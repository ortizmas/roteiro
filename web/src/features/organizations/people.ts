// Pessoas da instituição: tipos e regras puras (testadas com node --test).

export type Person = { id: number; name: string; phone: string | null; email: string | null }
export type PersonFields = { name: string; phone: string; email: string }
export type PeoplePage = { data: Person[]; meta: { current_page: number; last_page: number; total: number } }

export const emptyPerson: PersonFields = { name: '', phone: '', email: '' }

// Campo vazio vira null: a API entende como "sem telefone" / "sem e-mail".
export function toPersonBody(fields: PersonFields) {
  return { name: fields.name.trim(), phone: fields.phone.trim() || null, email: fields.email.trim() || null }
}

export function toPersonFields(person: Person): PersonFields {
  return { name: person.name, phone: person.phone ?? '', email: person.email ?? '' }
}

export function peopleCount(total: number): string {
  if (total === 0) return 'Nenhuma pessoa cadastrada'
  return total === 1 ? '1 pessoa cadastrada' : `${total.toLocaleString('pt-BR')} pessoas cadastradas`
}

// Link "tel:" só com dígitos e "+", para o celular discar o número formatado de qualquer jeito.
export function phoneHref(phone: string): string {
  return 'tel:' + phone.replace(/[^\d+]/g, '')
}
