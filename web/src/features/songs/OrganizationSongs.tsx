import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { RecordList, RecordRow } from '../../components/RecordList'
import { errorMessage } from '../organizations/management'
import { deleteSong, listSongs, saveSong, songsKey } from './api'
import { songDetail, type Song, type SongFields } from './song'
import { useDebouncedValue } from './useDebouncedValue'

const empty: SongFields = { title: '', artist: '', key: '', link: '' }

// Área "Músicas" da instituição: todos os membros consultam; admin e editor cadastram, editam e excluem.
export default function OrganizationSongs({ slug, canManage }: { slug: string; canManage: boolean }) {
  const cache = useQueryClient()
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<Song>()
  const [feedback, setFeedback] = useState('')
  const term = useDebouncedValue(search.trim())
  const { register, handleSubmit, reset } = useForm<SongFields>({ defaultValues: empty })

  const songs = useQuery({
    // A busca e a página fazem parte da chave: cada combinação tem o próprio cache.
    queryKey: [...songsKey(slug), 'list', term, page],
    queryFn: ({ signal }) => listSongs(slug, { page, search: term || undefined }, signal),
    // Enquanto a próxima página carrega, a anterior continua na tela (sem "piscar").
    placeholderData: keepPreviousData,
    retry: false,
  })

  function closeForm() {
    reset(empty)
    setEditing(undefined)
  }

  const save = useMutation({
    mutationFn: (fields: SongFields) => saveSong(slug, fields, editing?.id),
    onSuccess: async (song) => {
      setFeedback(editing ? `Música “${song.title}” atualizada.` : `Música “${song.title}” cadastrada.`)
      closeForm()
      // Invalida lista e sugestões do editor, que usam a mesma chave base.
      await cache.invalidateQueries({ queryKey: songsKey(slug) })
    },
  })
  const remove = useMutation({
    mutationFn: (song: Song) => deleteSong(slug, song.id),
    onSuccess: async (_, song) => {
      setFeedback(`Música “${song.title}” excluída.`)
      if (editing?.id === song.id) closeForm()
      // Era a última música da página: volta uma página para não mostrar uma página vazia.
      if (songs.data?.data.length === 1) setPage(Math.max(1, page - 1))
      await cache.invalidateQueries({ queryKey: songsKey(slug) })
    },
  })

  function startEditing(song: Song) {
    save.reset()
    setFeedback('')
    setEditing(song)
    reset({ title: song.title, artist: song.artist ?? '', key: song.key ?? '', link: song.link ?? '' })
  }
  function confirmRemoval(song: Song) {
    if (window.confirm(`Excluir a música “${song.title}” da biblioteca? Os programas que já a usam não mudam.`)) {
      setFeedback('')
      remove.mutate(song)
    }
  }

  const fieldError = (field: keyof SongFields) => errorMessage(save.error, field)
  const busy = save.isPending || remove.isPending

  return <section className="song-library">
    {canManage && <form onSubmit={handleSubmit((fields) => { setFeedback(''); save.mutate(fields) })}>
      <fieldset disabled={save.isPending}>
        <legend>{editing ? 'Editar música' : 'Cadastrar música'}</legend>
        <label>Título <input required maxLength={255} {...register('title')} /></label>
        {fieldError('title') && <p role="alert">{fieldError('title')}</p>}
        <label>Artista ou ministério (opcional) <input maxLength={255} {...register('artist')} /></label>
        {fieldError('artist') && <p role="alert">{fieldError('artist')}</p>}
        <label>Tom (opcional) <input maxLength={10} placeholder="Ex.: G, F#m" {...register('key')} /></label>
        {fieldError('key') && <p role="alert">{fieldError('key')}</p>}
        <label>Link (opcional) <input type="url" maxLength={2048} placeholder="https://" {...register('link')} /></label>
        {fieldError('link') && <p role="alert">{fieldError('link')}</p>}
        <div className="member-role-actions">
          <button>{editing ? 'Salvar música' : 'Cadastrar música'}</button>
          {editing && <button type="button" onClick={() => { save.reset(); closeForm() }}>Cancelar edição</button>}
        </div>
      </fieldset>
    </form>}
    {save.isError && <p role="alert">{errorMessage(save.error)}</p>}
    {remove.isError && <p role="alert">{errorMessage(remove.error)}</p>}
    {feedback && <p role="status">{feedback}</p>}

    <label className="song-search">Buscar na biblioteca{' '}
      <input type="search" placeholder="Título ou artista" value={search}
        onChange={(event) => { setSearch(event.target.value); setPage(1) }} />
    </label>
    {songs.isPending && <p role="status">Carregando músicas…</p>}
    {songs.isError && <p role="alert">{errorMessage(songs.error)}</p>}
    {songs.data?.data.length === 0 && <div className="program-empty">
      <strong>{term ? 'Nenhuma música encontrada' : 'Nenhuma música cadastrada'}</strong>
      <p>{term ? 'Tente outro título ou artista.'
        : canManage ? 'Cadastre as músicas usadas nos programas. Elas aparecem como sugestão ao digitar o título de um item.'
          : 'As músicas da instituição aparecerão aqui.'}</p>
    </div>}
    {songs.data && songs.data.data.length > 0 && <RecordList>
      {songs.data.data.map((song) => <RecordRow key={song.id} title={song.title}
        detail={<>
          {songDetail(song)}
          {/* rel="noreferrer" impede que o site aberto acesse esta página pelo window.opener. */}
          {song.link && <>{songDetail(song) && ' · '}<a href={song.link} target="_blank" rel="noreferrer">Abrir link</a></>}
        </>}
        actions={canManage && <>
          <button type="button" disabled={busy} onClick={() => startEditing(song)}>Editar</button>
          <button type="button" className="program-delete" disabled={busy} onClick={() => confirmRemoval(song)}>Excluir</button>
        </>} />)}
    </RecordList>}
    {songs.data && songs.data.meta.last_page > 1 && <nav aria-label="Paginação de músicas">
      <button disabled={page <= 1} onClick={() => setPage(page - 1)}>Anterior</button>
      {' '}Página {page} de {songs.data.meta.last_page}{' '}
      <button disabled={page >= songs.data.meta.last_page} onClick={() => setPage(page + 1)}>Próxima</button>
    </nav>}
  </section>
}
