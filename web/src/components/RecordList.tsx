import type { ReactNode } from 'react'

export function RecordList({ children }: { children: ReactNode }) {
  return <ul className="record-list">{children}</ul>
}

export function RecordRow({ title, detail, actions }: {
  title: ReactNode
  detail?: ReactNode
  actions?: ReactNode
}) {
  return (
    <li className="record-row">
      <div className="record-summary">
        <strong>{title}</strong>
        {detail && <span className="record-subtitle">{detail}</span>}
      </div>
      {actions && <div className="record-actions">{actions}</div>}
    </li>
  )
}
