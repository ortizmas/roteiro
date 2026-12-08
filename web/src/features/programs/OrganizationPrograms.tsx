import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { client } from '../auth/session'
import { errorMessage, organizationPath } from '../organizations/management'
import ProgramForm from './ProgramForm'
import { navigationFeedback, programPath, programStatuses, type Program } from './program'

// Lista de programas da instituição. Cada linha é um link para a página do programa
// (/o/:slug/programas/:id); o detalhe fica em ProgramPage.
export default function OrganizationPrograms({ slug, canEdit }: { slug: string; canEdit: boolean }) {
  const cache = useQueryClient()
  const navigate = useNavigate()
  const location = useLocation()
  const [page, setPage] = useState(1)
  const [date, setDate] = useState('')
  const [status, setStatus] = useState('')
  const [creating, setCreating] = useState(false)
  // Aviso que pode chegar de outra tela, como "Programa excluído." depois de excluir na página do programa.
  const feedback = navigationFeedback(location.state)
  const url = organizationPath(slug) + '/programs'
  const key = ['organizations', slug, 'programs']
  const list = useQuery({
    queryKey: [...key, 'list', page, date, status],
    queryFn: async ({ signal }) => (await client.get<{ data: Program[]; meta: { last_page: number } }>(url, {
      signal, params: { page, date: date || undefined, status: status || undefined },
    })).data,
    retry: false,
  })

  return <section className="program-workbench">
    <h3>Programas</h3>
    <div className="program-toolbar">
    <label>Filtrar por data <input type="date" value={date} onChange={(e) => { setDate(e.target.value); setPage(1) }} /></label>{' '}
    <label>Filtrar por status <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1) }}>
      <option value="">Todos</option>
      {Object.entries(programStatuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </select></label>{' '}
    {canEdit && <button className="workspace-primary" onClick={() => setCreating(true)}>Novo programa</button>}
    </div>
    {feedback && <p role="status">{feedback}</p>}
    <div className="program-index">
    {list.isPending && <p role="status">Carregando programas…</p>}
    {list.isError && <p role="alert">{errorMessage(list.error)}</p>}
    {list.data && <>
      {list.data.data.length === 0 && <div className="program-empty">
        <strong>{date || status ? 'Nenhum programa corresponde aos filtros' : 'Nenhum programa cadastrado'}</strong>
        {date || status
          ? <button onClick={() => { setDate(''); setStatus(''); setPage(1) }}>Limpar filtros</button>
          : <p>{canEdit ? 'Crie um programa para começar a organizar a programação.' : 'Os programas da instituição aparecerão aqui.'}</p>}
      </div>}
      {list.data.data.length > 0 && <div className="program-index-head" aria-hidden="true">
        <span>Programa</span><span>Data e status</span>
      </div>}
      <ul>{list.data.data.map((row) => <li key={row.id}>
        {/* Um <Link> (e não um botão) porque abrir o programa muda a URL: dá para abrir em outra aba e voltar. */}
        <Link className="program-index-link" to={programPath(slug, row.id)}>
          <strong>{row.title}</strong>
          <span className="program-row-meta">
            <time dateTime={row.date}>{row.date.split('-').reverse().join('/')}</time>
            <span className="program-status" data-published={row.status === 'published'}>{programStatuses[row.status as keyof typeof programStatuses]}</span>
          </span>
        </Link>
      </li>)}</ul>
      {list.data.meta.last_page > 1 && <nav aria-label="Paginação de programas">
        <button disabled={page === 1} onClick={() => setPage(page - 1)}>Anterior</button>
        {' '}Página {page} de {list.data.meta.last_page}{' '}
        <button disabled={page >= list.data.meta.last_page} onClick={() => setPage(page + 1)}>Próxima</button>
      </nav>}
    </>}
    </div>
    <div className="program-inspector">
    {canEdit && creating && <ProgramForm kind="program" method="post" url={url} label="Cadastrar programa"
      onCancel={() => setCreating(false)} onSaved={async (savedId) => {
        setCreating(false)
        await cache.invalidateQueries({ queryKey: key })
        // O programa recém-criado ganha a própria página; levamos o aviso junto no state.
        if (savedId !== undefined) navigate(programPath(slug, savedId), { state: { feedback: 'Programa criado.' } })
      }} />}
    </div>
  </section>
}
