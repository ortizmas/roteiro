import { useQuery } from '@tanstack/react-query'
import { useParams } from 'react-router-dom'
import { status } from '../auth/session'
import { fetchPublicProgram, type PublicItem } from './api'

// Página aberta por quem recebeu o link: não exige login e não tem botões de edição.
export default function PublicProgramPage() {
  const { token = '' } = useParams()
  const program = useQuery({
    queryKey: ['public-program', token],
    queryFn: ({ signal }) => fetchPublicProgram(token, signal),
    // 404 significa link inválido, trocado ou programa em rascunho: tentar de novo não adianta.
    retry: false,
  })

  return <main className="public-program">
    {program.isPending && <p role="status">Carregando programa…</p>}
    {program.isError && <section className="workspace-surface">
      <h1>{status(program.error) === 404 ? 'Programa indisponível' : 'Não foi possível carregar o programa'}</h1>
      <p>{status(program.error) === 404
        ? 'O link pode ter sido trocado ou desativado, ou o programa ainda não foi publicado.'
        : 'Tente novamente em instantes.'}</p>
    </section>}
    {program.data && <article className="workspace-surface">
      <p className="public-program-organization">{program.data.organization.name}</p>
      <h1>{program.data.title}</h1>
      <p className="public-program-headline">
        {[formatDate(program.data.date), program.data.start_time, program.data.location].filter(Boolean).join(' · ')}
      </p>
      {program.data.sections.map((section) => <section key={section.id}>
        <h2>{section.title}</h2>
        <ul>{section.items.map((item) => <PublicItemRow key={item.id} item={item} />)}</ul>
      </section>)}
    </article>}
  </main>
}

// Componente recursivo: um item desenha seus subitens com o mesmo componente.
function PublicItemRow({ item }: { item: PublicItem }) {
  return <li>
    <span className="public-program-time">{item.start_time ?? ''}</span>
    <div>
      <strong>{item.title}</strong>
      {item.duration_minutes !== null && <small> ({item.duration_minutes} min)</small>}
      {item.people.length > 0 && <span> — {item.people.join(', ')}</span>}
      {item.notes && <p className="public-program-notes">{item.notes}</p>}
      {item.subitems.length > 0 && <ul>{item.subitems.map((child) => <PublicItemRow key={child.id} item={child} />)}</ul>}
    </div>
  </li>
}

// "2026-11-21" vira "sábado, 21/11/2026". O T12:00 evita que o fuso mude o dia.
function formatDate(date: string) {
  return new Date(date + 'T12:00:00').toLocaleDateString('pt-BR', {
    weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric',
  })
}
