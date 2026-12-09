import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { client } from '../auth/session'
import { errorMessage, organizationPath, write } from './management'

type Fields = { name: string; phone: string; email: string }
type Person = { id: number; name: string; phone: string | null; email: string | null }
type Operation = { kind: 'save'; id?: number; fields: Fields } | { kind: 'delete'; id: number }

export default function OrganizationPeople({ slug, canManage }: { slug: string; canManage: boolean }) {
  const cache = useQueryClient()
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<number>()
  const [removing, setRemoving] = useState<number>()
  const { register, handleSubmit, reset } = useForm<Fields>({ defaultValues: { name: '', phone: '', email: '' } })
  const url = organizationPath(slug) + '/people'
  const key = ['organizations', slug, 'people']
  const people = useQuery({
    queryKey: [...key, page],
    queryFn: async ({ signal }) => {
      const { data } = await client.get<{ data: Person[]; meta: { last_page: number } }>(url, { signal, params: { page } })
      return data
    },
    retry: false,
  })

  const change = useMutation({
    mutationFn: (operation: Operation) => {
      if (operation.kind === 'delete') return write('delete', url + '/' + operation.id)
      // Campo vazio vira null: a API entende como "sem telefone" / "sem e-mail".
      const fields = { name: operation.fields.name, phone: operation.fields.phone || null, email: operation.fields.email || null }
      return operation.id ? write('put', url + '/' + operation.id, fields) : write('post', url, fields)
    },
    onSuccess: async (_, operation) => {
      if (operation.kind === 'save') {
        reset()
        setEditing(undefined)
      } else {
        setRemoving(undefined)
        if (editing === operation.id) {
          reset()
          setEditing(undefined)
        }
        if (people.data?.data.length === 1) setPage(Math.max(1, page - 1))
      }
      await cache.invalidateQueries({ queryKey: key })
    },
  })

  return (
    <section>
      <h3>Pessoas</h3>
      {canManage && (
        <form onSubmit={handleSubmit((fields) => change.mutate({ kind: 'save', id: editing, fields }))}>
          <fieldset disabled={change.isPending}>
            <legend>{editing === undefined ? 'Cadastrar pessoa' : 'Editar pessoa'}</legend>
            <label>Nome da pessoa <input required maxLength={255} {...register('name')} /></label>
            {errorMessage(change.error, 'name') && <p role="alert">{errorMessage(change.error, 'name')}</p>}
            <label>Telefone (opcional) <input type="tel" maxLength={50} {...register('phone')} /></label>
            {errorMessage(change.error, 'phone') && <p role="alert">{errorMessage(change.error, 'phone')}</p>}
            {/* O e-mail é usado para avisar a pessoa quando ela é escalada em um programa. */}
            <label>E-mail (opcional, para avisos de escala) <input type="email" maxLength={255} {...register('email')} /></label>
            {errorMessage(change.error, 'email') && <p role="alert">{errorMessage(change.error, 'email')}</p>}
            <button>{editing === undefined ? 'Cadastrar pessoa' : 'Salvar pessoa'}</button>
            {editing !== undefined && (
              <button type="button" onClick={() => {
                change.reset()
                reset()
                setEditing(undefined)
              }}>Cancelar edição</button>
            )}
          </fieldset>
        </form>
      )}
      {change.isError && <p role="alert">{errorMessage(change.error)}</p>}
      {change.isSuccess && <p role="status">{change.variables?.kind === 'delete' ? 'Pessoa excluída.' : 'Pessoa salva.'}</p>}
      {people.isPending && <p role="status">Carregando pessoas…</p>}
      {people.isError && <p role="alert">{errorMessage(people.error)}</p>}
      {people.data && (
        <>
          {people.data.data.length === 0 && <p>Nenhuma pessoa cadastrada nesta página.</p>}
          <ul style={{ overflowWrap: 'anywhere' }}>
            {people.data.data.map((person) => (
              <li key={person.id}>
                {person.name}{person.phone && ' · ' + person.phone}{person.email && ' · ' + person.email}{' '}
                {canManage && (
                  <>
                    <button disabled={change.isPending} onClick={() => {
                      change.reset()
                      setEditing(person.id)
                      reset({ name: person.name, phone: person.phone ?? '', email: person.email ?? '' })
                    }}>Editar</button>{' '}
                    {removing === person.id ? (
                      <>
                        <button disabled={change.isPending} onClick={() => change.mutate({ kind: 'delete', id: person.id })}>
                          Confirmar exclusão
                        </button>{' '}
                        <button disabled={change.isPending} onClick={() => setRemoving(undefined)}>Cancelar exclusão</button>
                      </>
                    ) : <button disabled={change.isPending} onClick={() => setRemoving(person.id)}>Excluir</button>}
                  </>
                )}
              </li>
            ))}
          </ul>
          {people.data.meta.last_page > 1 && (
            <nav aria-label="Paginação de pessoas">
              <button disabled={page <= 1 || change.isPending} onClick={() => setPage(page - 1)}>Anterior</button>
              {' '}Página {page} de {people.data.meta.last_page}{' '}
              <button disabled={page >= people.data.meta.last_page || change.isPending} onClick={() => setPage(page + 1)}>Próxima</button>
            </nav>
          )}
        </>
      )}
    </section>
  )
}
