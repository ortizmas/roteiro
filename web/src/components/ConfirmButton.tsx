import { useState, type ReactNode } from 'react'
import type { ActionIconName } from './ActionIcon'
import IconButton from './IconButton'

// Ação que pede confirmação no próprio lugar, sem window.confirm:
// o botão vira "mensagem + Confirmar + Cancelar", com o foco em Cancelar (a opção segura).
// Escape também cancela.
export default function ConfirmButton({ children, icon, label, message, confirmLabel, tone = 'danger', disabled, className, onConfirm }: {
  /** Conteúdo do botão inicial. Sem children, use `icon` + `label` (botão só com ícone). */
  children?: ReactNode
  icon?: ActionIconName
  /** Nome acessível do botão inicial e do grupo de confirmação, ex.: "Excluir item: Abertura". */
  label: string
  /** O que vai acontecer, em uma frase curta. */
  message: string
  /** Texto do botão que confirma, ex.: "Excluir". */
  confirmLabel: string
  tone?: 'danger' | 'default'
  disabled?: boolean
  className?: string
  onConfirm: () => void
}) {
  const [asking, setAsking] = useState(false)

  if (asking) return <span className="ui-confirm" role="group" aria-label={label} data-tone={tone}
    onKeyDown={(event) => { if (event.key === 'Escape') setAsking(false) }}>
    <span>{message}</span>
    <button type="button" className={tone === 'danger' ? 'ui-danger' : 'ui-primary'} disabled={disabled}
      onClick={() => { setAsking(false); onConfirm() }}>{confirmLabel}</button>
    <button type="button" autoFocus onClick={() => setAsking(false)}>Cancelar</button>
  </span>

  if (!children && icon) return <IconButton icon={icon} label={label} tone={tone} disabled={disabled} className={className}
    onClick={() => setAsking(true)} />

  return <button type="button" className={className} disabled={disabled} aria-label={children ? undefined : label}
    onClick={() => setAsking(true)}>{children}</button>
}
