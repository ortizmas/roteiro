// Membros da instituição: regras puras (testadas com node --test).
// Os tipos ficam em api.ts porque dependem de Role (management.ts), que importa o cliente HTTP.

// A API devolve no máximo 25 candidatos; com 25, provavelmente há mais e vale pedir para refinar a busca.
export const candidateLimit = 25

export function membersCount(total: number): string {
  if (total === 0) return 'Nenhum membro'
  return total === 1 ? '1 membro' : `${total.toLocaleString('pt-BR')} membros`
}
