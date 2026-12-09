import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { errorMessage } from '../organizations/management'
import ActionIcon from './ActionIcon'
import { getNotifications, notifyResponsibles } from './api'
import { awaitingNotice, notificationLabels, notifyBlockReason, queuedMessage, todayInSaoPaulo } from './notifications'
import type { Program } from './program'

// Seção "Avisar responsáveis" do menu Compartilhar: mostra quem já recebeu o e-mail e,
// para admin e editor, o botão que coloca na fila os avisos que faltam.
export default function NotificationsPanel({ program, programUrl, canEdit }: {
  program: Program; programUrl: string; canEdit: boolean
}) {
  const cache = useQueryClient()
  // O painel só existe com o menu aberto; cada vez que ele abre, a consulta busca a situação atualizada.
  const key = [programUrl, 'notifications']
  const notices = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => getNotifications(programUrl, signal),
    retry: false,
  })
  const notify = useMutation({
    mutationFn: () => notifyResponsibles(programUrl),
    // A resposta já traz a lista atualizada: gravamos direto no cache, sem outra requisição.
    onSuccess: ({ notices: updated }) => cache.setQueryData(key, updated),
  })

  const list = notices.data ?? []
  const blocked = notices.data ? notifyBlockReason(program, list, todayInSaoPaulo()) : undefined
  // Os erros 422 da API vêm em campos diferentes conforme o motivo.
  const fieldError = ['status', 'date', 'people'].map((field) => errorMessage(notify.error, field)).find(Boolean)

  return <div className="share-menu-section">
    <h5>Avisar responsáveis</h5>
    <p>Cada responsável com e-mail recebe uma mensagem com os itens dele. Quem já foi avisado não recebe de novo.</p>
    {notices.isPending && <p role="status">Carregando responsáveis…</p>}
    {notices.isError && <p role="alert">{errorMessage(notices.error)}</p>}
    {notices.data && list.length > 0 && <ul className="notification-list">
      {list.map((notice) => <li key={notice.person.id} title={notice.assignments.join('\n')}>
        <span>{notice.person.name}</span>
        <span className="ui-badge" data-tone={notice.status === 'sent' ? 'success' : 'neutral'}>{notificationLabels[notice.status]}</span>
      </li>)}
    </ul>}
    {canEdit && notices.data && <div className="share-menu-row">
      <button type="button" disabled={notify.isPending || blocked !== undefined} onClick={() => notify.mutate()}>
        <ActionIcon name="message" /> {notify.isPending ? 'Avisando…' : `Avisar (${awaitingNotice(list)})`}
      </button>
    </div>}
    {canEdit && blocked && <p className="share-menu-warning">{blocked}</p>}
    {notify.isSuccess && <p role="status">{queuedMessage(notify.data.queued)}</p>}
    {notify.isError && <p role="alert">{fieldError ?? errorMessage(notify.error)}</p>}
  </div>
}
