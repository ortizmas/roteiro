import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { session, status } from '../auth/session'
import { errorMessage, roleLabels } from '../organizations/management'
import { acceptInvitation, fetchInvitationPreview } from './api'
import { formatDateTime } from './format'

// Página aberta pelo link do e-mail (/convites/:token). Fica fora do painel porque quem chega aqui pode não ter login.
export default function InvitationPage() {
  const { token = '' } = useParams()
  const navigate = useNavigate()
  const cache = useQueryClient()
  const user = useQuery(session)
  const preview = useQuery({
    queryKey: ['invitation', token],
    queryFn: ({ signal }) => fetchInvitationPreview(token, signal),
    // 404 e 410 não mudam com uma nova tentativa.
    retry: false,
  })
  const accept = useMutation({
    mutationFn: () => acceptInvitation(token),
    onSuccess: async ({ organization }) => {
      // A sessão (/auth/me) lista as instituições do usuário: recarregamos para a nova aparecer no seletor.
      await cache.invalidateQueries(session)
      navigate('/o/' + encodeURIComponent(organization.slug), { replace: true })
    },
  })
  // Depois de entrar ou criar a conta, o login traz a pessoa de volta para cá.
  const returnHere = { from: '/convites/' + encodeURIComponent(token) }

  return <main className="public-program">
    <section className="workspace-surface">
      {preview.isPending && <p role="status">Carregando convite…</p>}
      {preview.isError && <>
        <h1>Convite indisponível</h1>
        <p>{status(preview.error) === 410
          ? 'Este convite expirou. Peça um novo convite ao administrador da instituição.'
          : status(preview.error) === 404
            ? 'O link é inválido, já foi usado ou foi substituído por um convite mais recente.'
            : 'Não foi possível carregar o convite. Tente novamente em instantes.'}</p>
        <Link to="/painel">Ir para o Roteiro</Link>
      </>}
      {preview.data && <>
        <p className="public-program-organization">Convite</p>
        <h1>{preview.data.organization.name}</h1>
        <p>Você foi convidado para participar com o papel <strong>{roleLabels[preview.data.role]}</strong>.</p>
        <p><small>Enviado para {preview.data.email} · vale até {formatDateTime(preview.data.expires_at)}</small></p>

        {user.isPending && <p role="status">Verificando sessão…</p>}
        {user.isSuccess && !user.data && <>
          <p>Entre com a conta de <strong>{preview.data.email}</strong> para aceitar. Ainda não tem conta? Crie uma com esse e-mail.</p>
          <div className="member-role-actions">
            <Link to="/login" state={returnHere}>Entrar</Link>
            <Link to="/cadastro" state={returnHere}>Criar conta</Link>
          </div>
        </>}
        {user.data && <>
          {user.data.email.toLowerCase() !== preview.data.email &&
            <p role="alert">Você entrou como {user.data.email}. Este convite só pode ser aceito pela conta de {preview.data.email}.</p>}
          <button disabled={accept.isPending} onClick={() => accept.mutate()}>
            {accept.isPending ? 'Aceitando…' : 'Aceitar convite'}
          </button>
          {accept.isError && <p role="alert">{acceptError(accept.error)}</p>}
        </>}
      </>}
    </section>
  </main>
}

// Mensagens da API para os casos do aceite; as demais usam o texto padrão.
function acceptError(error: unknown) {
  const code = status(error)
  if (code === 410) return 'Este convite expirou. Peça um novo convite ao administrador.'
  if (code === 404) return 'O convite não é mais válido: ele já foi usado, cancelado ou substituído.'
  if (code === 409) return 'Você já é membro desta instituição.'
  if (code === 403) return 'Este convite foi enviado para outro e-mail ou a instituição está suspensa.'
  return errorMessage(error)
}
