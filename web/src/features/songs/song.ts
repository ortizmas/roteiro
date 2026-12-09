// Música da biblioteca da instituição (GET /organizations/{slug}/songs).
export type Song = { id: number; title: string; artist: string | null; key: string | null; link: string | null }

// Campos do formulário: no formulário tudo é texto; o vazio vira null ao enviar.
export type SongFields = { title: string; artist: string; key: string; link: string }

export type SongPage = { data: Song[]; meta: { current_page: number; last_page: number; total: number } }

// "Grande é o Senhor — Adhemar de Campos · Tom G": usado na lista e nas sugestões do editor.
export function songDetail(song: Song) {
  return [song.artist, song.key && 'Tom ' + song.key].filter(Boolean).join(' · ')
}

// Resumo acima da lista: total da biblioteca ou quantos resultados a busca achou.
export function songsCount(total: number, term: string) {
  const noun = total === 1 ? 'música' : 'músicas'
  if (term) return total === 0 ? `Nada encontrado para “${term}”` : `${total.toLocaleString('pt-BR')} ${noun} para “${term}”`
  return total === 0 ? 'Biblioteca vazia' : `${total.toLocaleString('pt-BR')} ${noun} na biblioteca`
}
