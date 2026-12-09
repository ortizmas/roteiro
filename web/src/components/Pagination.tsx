import ActionIcon from './ActionIcon'

// Paginação simples (anterior / próxima). Só aparece quando há mais de uma página.
export default function Pagination({ label, page, lastPage, disabled, onChange }: {
  /** Nome da navegação para o leitor de tela, ex.: "Paginação de pessoas". */
  label: string
  page: number
  lastPage: number
  disabled?: boolean
  onChange: (page: number) => void
}) {
  if (lastPage <= 1) return null
  return <nav aria-label={label} className="ui-pagination">
    <button type="button" disabled={disabled || page <= 1} onClick={() => onChange(page - 1)}>
      <ActionIcon name="left" /> Anterior
    </button>
    <span aria-live="polite">Página {page} de {lastPage}</span>
    <button type="button" disabled={disabled || page >= lastPage} onClick={() => onChange(page + 1)}>
      Próxima <ActionIcon name="right" />
    </button>
  </nav>
}
