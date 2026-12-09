import type { ComponentProps } from 'react'
import ActionIcon from './ActionIcon'

type SearchFieldProps = Omit<ComponentProps<'input'>, 'type'> & {
  /** Rótulo para o leitor de tela; o placeholder mostra o exemplo visível. */
  label: string
}

// Campo de busca da barra de uma listagem: lupa à esquerda, rótulo só para o leitor de tela.
export default function SearchField({ label, ...input }: SearchFieldProps) {
  return <label className="ui-search">
    <span className="ui-visually-hidden">{label}</span>
    <ActionIcon name="search" />
    <input type="search" autoComplete="off" {...input} />
  </label>
}
