// "2026-12-15T19:30:00Z" vira "15/12/2026, 16:30", sempre no horário de Brasília.
export function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' })
}
