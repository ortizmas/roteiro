import type { InputHTMLAttributes } from 'react'
import type { UseFormRegisterReturn } from 'react-hook-form'

interface AuthFieldProps {
  label: string
  field: UseFormRegisterReturn
  error?: string
  type?: InputHTMLAttributes<HTMLInputElement>['type']
  autoComplete: string
}

export default function AuthField({ label, field, error, type = 'text', autoComplete }: AuthFieldProps) {
  const id = field.name

  return (
    <div>
      <label htmlFor={id}>{label}</label>
      <input {...field} id={id} type={type} autoComplete={autoComplete}
        aria-invalid={Boolean(error)} aria-describedby={error ? id + '-error' : undefined} />
      {error && <p id={id + '-error'} role="alert">{error}</p>}
    </div>
  )
}
