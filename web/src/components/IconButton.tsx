import type { ComponentProps } from 'react'
import ActionIcon, { type ActionIconName } from './ActionIcon'

type IconButtonProps = Omit<ComponentProps<'button'>, 'children'> & {
  icon: ActionIconName
  /** Texto lido pelo leitor de tela e mostrado ao passar o mouse. Obrigatório: o botão não tem texto visível. */
  label: string
  /** "danger" pinta o hover de vermelho (ex.: excluir). */
  tone?: 'default' | 'danger'
}

// Botão quadrado só com ícone, para ações repetidas em cada linha de uma listagem.
export default function IconButton({ icon, label, tone = 'default', className, ...button }: IconButtonProps) {
  return <button type="button" aria-label={label} title={label} data-tone={tone}
    className={['ui-icon-button', className].filter(Boolean).join(' ')} {...button}>
    <ActionIcon name={icon} />
  </button>
}
