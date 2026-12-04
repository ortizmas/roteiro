import axios from 'axios'
import type { FieldPath, FieldValues, UseFormSetError } from 'react-hook-form'

export function setAuthFormErrors<T extends FieldValues>(
  error: unknown,
  fields: readonly FieldPath<T>[],
  setError: UseFormSetError<T>,
) {
  if (axios.isAxiosError<{ errors?: Record<string, string[]> }>(error)) {
    if (error.response?.status === 422) {
      const validation = error.response.data.errors
      const invalidFields = fields.filter((name) => validation?.[name]?.[0])
      for (const name of invalidFields) {
        setError(name, { message: validation?.[name]?.[0] })
      }
      if (invalidFields.length) return
    }
    if (error.response?.status === 429) {
      setError('root', { message: 'Muitas tentativas. Aguarde um minuto e tente novamente.' })
      return
    }
  }
  setError('root', { message: 'Não foi possível concluir a solicitação. Tente novamente.' })
}
