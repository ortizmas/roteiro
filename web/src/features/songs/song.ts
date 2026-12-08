// Música da biblioteca da instituição (GET /organizations/{slug}/songs).
export type Song = { id: number; title: string; artist: string | null; key: string | null; link: string | null }

// Campos do formulário: no formulário tudo é texto; o vazio vira null ao enviar.
export type SongFields = { title: string; artist: string; key: string; link: string }

export type SongPage = { data: Song[]; meta: { current_page: number; last_page: number; total: number } }

// "Grande é o Senhor — Adhemar de Campos · Tom G": usado na lista e nas sugestões do editor.
export function songDetail(song: Song) {
  return [song.artist, song.key && 'Tom ' + song.key].filter(Boolean).join(' · ')
}
