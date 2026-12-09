import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import ActionIcon from '../../components/ActionIcon'
import EmptyState from '../../components/EmptyState'
import IconButton from '../../components/IconButton'
import NavIcon from '../../components/NavIcon'
import Pagination from '../../components/Pagination'
import { RecordList, RecordRow } from '../../components/RecordList'
import SearchField from '../../components/SearchField'
import TextField from '../../components/TextField'
import { errorMessage } from '../organizations/management'
import { deleteSong, listSongs, saveSong, songsKey } from './api'
import { songsCount, type Song, type SongFields } from './song'
import { useDebouncedValue } from './useDebouncedValue'

const empty: SongFields = { title: '', artist: '', key: '', link: '' }
const toFields = (song: Song): SongFields => ({ title: song.title, artist: song.artist ?? '', key: song.key ?? '', link: song.link ?? '' })

// Formulário aberto no topo (nova música) ou no lugar da linha (edição), um por vez.
type FormState = { mode: 'create' } | { mode: 'edit'; song: Song }

// Área "Músicas": segue a tela de referência Pessoas (docs/DESIGN-SYSTEM.md).
// Todos os membros consultam; admin e editor cadastram, editam e excluem.
// As músicas daqui aparecem como sugestão no título dos itens do programa (SongTitleInput).
export default function OrganizationSongs({ slug, canManage }: { slug: string; canManage: boolean }) {
  const cache = useQueryClient()
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [form, setForm] = useState<FormState>()
  const [removing, setRemoving] = useState<number>()
  const [feedback, setFeedback] = useState('')
  const term = useDebouncedValue(search.trim())

  const songs = useQuery({
    // A busca e a página fazem parte da chave: cada combinação tem o próprio cache.
    queryKey: [...songsKey(slug), 'list', term, page],
    queryFn: ({ signal }) => listSongs(slug, { page, search: term || undefined }, signal),
    placeholderData: keepPreviousData,
    retry: false,
  })

  // Invalida lista e sugestões do editor de programa, que usam a mesma chave base.
  const refresh = () => cache.invalidateQueries({ queryKey: songsKey(slug) })
  const save = useMutation({
    mutationFn: ({ fields, id }: { fields: SongFields; id?: number }) => saveSong(slug, fields, id),
    onSuccess: async (song, { id }) => {
      setFeedback(id === undefined ? `Música cadastrada: ${song.title}.` : `Música atualizada: ${song.title}.`)
      setForm(undefined)
      await refresh()
    },
  })
  const remove = useMutation({
    mutationFn: (song: Song) => deleteSong(slug, song.id),
    onSuccess: async (_, song) => {
      setFeedback(`Música excluída: ${song.title}.`)
      setRemoving(undefined)
      if (form?.mode === 'edit' && form.song.id === song.id) setForm(undefined)
      // Era a última música da página: volta uma página para não mostrar uma página vazia.
      if (songs.data?.data.length === 1) setPage(Math.max(1, page - 1))
      await refresh()
    },
  })

  function openForm(next: FormState | undefined) {
    save.reset()
    remove.reset()
    setFeedback('')
    setRemoving(undefined)
    setForm(next)
  }

  const busy = save.isPending || remove.isPending
  const list = songs.data?.data ?? []
  const formProps = { pending: save.isPending, error: save.error, onCancel: () => openForm(undefined) }

  return <section className="song-library">
    <div className="ui-toolbar">
      <SearchField label="Buscar na biblioteca" placeholder="Buscar por título ou artista" value={search}
        onChange={(event) => { setSearch(event.target.value); setPage(1) }} />
      {canManage && form?.mode !== 'create' && <button type="button" className="ui-primary" onClick={() => openForm({ mode: 'create' })}>
        <ActionIcon name="add" /> Nova música
      </button>}
    </div>
    {songs.data && <p className="ui-toolbar-summary ui-list-summary" aria-live="polite">{songsCount(songs.data.meta.total, term)}</p>}

    {form?.mode === 'create' && <SongForm {...formProps} onSubmit={(fields) => save.mutate({ fields })} />}

    {feedback && <p role="status" className="ui-notice">{feedback}</p>}
    {remove.isError && <p role="alert" className="ui-notice">{errorMessage(remove.error)}</p>}

    {songs.isPending && <>
      <p role="status" className="ui-visually-hidden">Carregando músicas…</p>
      <ul className="record-list" aria-hidden="true">
        {[0, 1, 2].map((row) => <li key={row} className="record-row ui-skeleton-row">
          <span className="ui-avatar ui-skeleton" /><span className="ui-skeleton" />
        </li>)}
      </ul>
    </>}
    {songs.isError && <div role="alert" className="ui-notice">
      {errorMessage(songs.error)}{' '}
      <button type="button" onClick={() => void songs.refetch()}>Tentar novamente</button>
    </div>}

    {songs.data && list.length === 0 && (term
      ? <EmptyState icon="music" title="Nenhuma música encontrada"
        action={<button type="button" onClick={() => { setSearch(''); setPage(1) }}>Limpar busca</button>}>
        Tente outro título ou artista.
      </EmptyState>
      : <EmptyState icon="music" title="Nenhuma música cadastrada"
        action={canManage && form?.mode !== 'create' && <button type="button" onClick={() => openForm({ mode: 'create' })}>
          <ActionIcon name="add" /> Cadastrar a primeira música
        </button>}>
        {canManage
          ? 'Cadastre as músicas usadas nos programas. Elas aparecem como sugestão ao digitar o título de um item.'
          : 'As músicas da instituição aparecerão aqui.'}
      </EmptyState>)}

    {list.length > 0 && <RecordList label="Músicas">
      {list.map((song) => form?.mode === 'edit' && form.song.id === song.id
        ? <li key={song.id} className="record-row record-row-editing">
          <SongForm {...formProps} song={song} onSubmit={(fields) => save.mutate({ fields, id: song.id })} />
        </li>
        : <RecordRow key={song.id} title={song.title}
          leading={<span className="ui-avatar" data-variant="icon"><NavIcon name="music" size={16} /></span>}
          detail={<SongMeta song={song} />}
          actions={canManage && (removing === song.id
            ? <span className="ui-confirm" role="group" aria-label={'Excluir ' + song.title}
              onKeyDown={(event) => { if (event.key === 'Escape') setRemoving(undefined) }}>
              <span>Excluir? Programas que já a usam não mudam.</span>
              <button type="button" className="ui-danger" disabled={busy} onClick={() => remove.mutate(song)}>
                {remove.isPending ? 'Excluindo…' : 'Excluir'}
              </button>
              <button type="button" autoFocus disabled={busy} onClick={() => setRemoving(undefined)}>Cancelar</button>
            </span>
            : <>
              <IconButton icon="edit" label={'Editar ' + song.title} disabled={busy} onClick={() => openForm({ mode: 'edit', song })} />
              <IconButton icon="delete" tone="danger" label={'Excluir ' + song.title} disabled={busy}
                onClick={() => { openForm(undefined); setRemoving(song.id) }} />
            </>)} />)}
    </RecordList>}

    {songs.data && <Pagination label="Paginação de músicas" page={page} lastPage={songs.data.meta.last_page}
      disabled={busy} onChange={(next) => { openForm(undefined); setPage(next) }} />}
  </section>
}

// Artista, tom (em destaque, porque é o que a banda procura) e link.
function SongMeta({ song }: { song: Song }) {
  if (!song.artist && !song.key && !song.link) return <span className="ui-meta-muted">Sem artista ou tom</span>
  return <span className="ui-meta">
    {song.key && <span className="ui-badge">Tom {song.key}</span>}
    {song.artist && <span>{song.artist}</span>}
    {/* rel="noreferrer" impede que o site aberto acesse esta página pelo window.opener. */}
    {song.link && <a href={song.link} target="_blank" rel="noreferrer"><ActionIcon name="external" size={14} /><span>Abrir link</span></a>}
  </span>
}

function SongForm({ song, pending, error, onSubmit, onCancel }: {
  song?: Song
  pending: boolean
  error: unknown
  onSubmit: (fields: SongFields) => void
  onCancel: () => void
}) {
  const { register, handleSubmit } = useForm<SongFields>({ defaultValues: song ? toFields(song) : empty })
  const fieldError = (field: keyof SongFields) => errorMessage(error, field)

  return <form className="ui-form-panel" onSubmit={handleSubmit(onSubmit)}
    onKeyDown={(event) => { if (event.key === 'Escape') onCancel() }}>
    <fieldset disabled={pending}>
      <legend>{song ? 'Editar música' : 'Nova música'}</legend>
      <div className="ui-form-grid">
        <TextField label="Título" required maxLength={255} autoFocus autoComplete="off" error={fieldError('title')} {...register('title')} />
        <TextField label="Artista ou ministério (opcional)" maxLength={255} autoComplete="off" error={fieldError('artist')} {...register('artist')} />
        <TextField label="Tom (opcional)" maxLength={10} placeholder="Ex.: G, F#m" autoComplete="off" error={fieldError('key')} {...register('key')} />
        <TextField label="Link (opcional)" type="url" maxLength={2048} placeholder="https://" error={fieldError('link')}
          hint="Cifra, vídeo ou playlist." {...register('link')} />
      </div>
      {Boolean(error) && <p role="alert" className="ui-notice">{errorMessage(error)}</p>}
      <div className="ui-form-actions">
        <button className="ui-primary">{pending ? 'Salvando…' : song ? 'Salvar alterações' : 'Cadastrar música'}</button>
        <button type="button" onClick={onCancel}>Cancelar</button>
      </div>
    </fieldset>
  </form>
}
