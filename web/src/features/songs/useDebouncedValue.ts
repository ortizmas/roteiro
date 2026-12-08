import { useEffect, useState } from 'react'

/**
 * Devolve `value` só depois que ele fica `delay` ms sem mudar.
 * Assim, digitar "grande" faz uma busca na API, e não uma por letra.
 */
export function useDebouncedValue<T>(value: T, delay = 300) {
  const [debounced, setDebounced] = useState(value)

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay)
    // A limpeza roda quando o valor muda antes do prazo: o timer anterior é cancelado.
    return () => clearTimeout(timer)
  }, [value, delay])

  return debounced
}
