import type { ReactNode } from 'react'
import NavIcon, { type NavIconName } from './NavIcon'

// Estado vazio de uma listagem: diz o que falta e, quando possível, oferece a próxima ação.
export default function EmptyState({ icon, title, children, action }: {
  icon: NavIconName
  title: string
  children?: ReactNode
  action?: ReactNode
}) {
  return <div className="ui-empty">
    <span className="ui-empty-icon"><NavIcon name={icon} size={22} /></span>
    <strong>{title}</strong>
    {children && <p>{children}</p>}
    {action}
  </div>
}
