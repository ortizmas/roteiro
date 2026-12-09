import { useId, type ComponentProps } from 'react'

type TextFieldProps = ComponentProps<'input'> & {
  label: string
  /** Texto de apoio abaixo do campo. */
  hint?: string
  /** Mensagem de erro da API para este campo. */
  error?: string
}

// Campo de texto padrão: rótulo em cima, dica e erro embaixo, ligados ao input
// por aria-describedby para o leitor de tela ler tudo junto.
// No React 19 `ref` é uma prop comum, então funciona direto com register() do React Hook Form.
export default function TextField({ label, hint, error, id, ...input }: TextFieldProps) {
  const generated = useId()
  const inputId = id ?? generated
  const hintId = hint ? inputId + '-hint' : undefined
  const errorId = error ? inputId + '-error' : undefined
  return <div className="ui-field">
    <label htmlFor={inputId}>{label}</label>
    <input id={inputId} aria-invalid={error ? true : undefined}
      aria-describedby={[errorId, hintId].filter(Boolean).join(' ') || undefined} {...input} />
    {error && <small id={errorId} className="ui-field-error">{error}</small>}
    {hint && !error && <small id={hintId} className="ui-field-hint">{hint}</small>}
  </div>
}
