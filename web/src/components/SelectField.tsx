import { useId, type ComponentProps } from 'react'

type SelectFieldProps = ComponentProps<'select'> & {
  label: string
  hint?: string
  error?: string
}

// Mesmo padrão do TextField, para <select>: rótulo em cima, dica ou erro embaixo.
export default function SelectField({ label, hint, error, id, children, ...select }: SelectFieldProps) {
  const generated = useId()
  const selectId = id ?? generated
  const hintId = hint ? selectId + '-hint' : undefined
  const errorId = error ? selectId + '-error' : undefined
  return <div className="ui-field">
    <label htmlFor={selectId}>{label}</label>
    <select id={selectId} aria-invalid={error ? true : undefined}
      aria-describedby={[errorId, hintId].filter(Boolean).join(' ') || undefined} {...select}>
      {children}
    </select>
    {error && <small id={errorId} className="ui-field-error">{error}</small>}
    {hint && !error && <small id={hintId} className="ui-field-hint">{hint}</small>}
  </div>
}
