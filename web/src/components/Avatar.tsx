import { initials } from './initials'

// Círculo com as iniciais. É decorativo: o nome completo sempre aparece ao lado.
export default function Avatar({ name }: { name: string }) {
  return <span className="ui-avatar" aria-hidden="true">{initials(name)}</span>
}
