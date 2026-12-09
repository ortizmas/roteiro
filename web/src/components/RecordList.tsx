import type { ReactNode } from 'react'

// Listagem compacta de registros: uma linha por item, ações à direita.
export function RecordList({ children, label }: { children: ReactNode; label?: string }) {
  return <ul className="record-list" aria-label={label}>{children}</ul>
}

export function RecordRow({ title, detail, actions, leading }: {
  title: ReactNode
  detail?: ReactNode
  actions?: ReactNode
  /** Elemento à esquerda do título, ex.: <Avatar />. */
  leading?: ReactNode
}) {
  return (
    <li className="record-row">
      {leading}
      <div className="record-summary">
        <strong>{title}</strong>
        {detail && <span className="record-subtitle">{detail}</span>}
      </div>
      {actions && <div className="record-actions">{actions}</div>}
    </li>
  )
}
