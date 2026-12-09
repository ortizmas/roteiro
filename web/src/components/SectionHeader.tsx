import type { ReactNode } from 'react'

// Título de um bloco dentro da superfície (ex.: "Convites pendentes"), com contador opcional.
// Usa <h2> porque o <h1> da página já é o PageHeader.
export default function SectionHeader({ title, count, id, children }: {
  title: string
  count?: number
  /** id do <h2>, para a seção usar em aria-labelledby. */
  id?: string
  /** Ações à direita, se houver. */
  children?: ReactNode
}) {
  return <div className="ui-section-head">
    <h2 id={id}>{title}{count !== undefined && <span className="ui-count">{count}</span>}</h2>
    {children}
  </div>
}
