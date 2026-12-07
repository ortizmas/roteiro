import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router-dom'
import { session } from '../auth/session'
import { errorMessage, organizationPath, write } from './management'
import type { Organization } from './organization'

type Fields = Pick<Organization, 'name' | 'slug' | 'type'>

export default function OrganizationEditForm({ organization }: { organization: Organization }) {
  const cache = useQueryClient()
  const navigate = useNavigate()
  const { register, handleSubmit, reset } = useForm<Fields>({
    defaultValues: { name: organization.name, slug: organization.slug, type: organization.type },
  })
  const save = useMutation({
    mutationFn: (values: Fields) => write('put', organizationPath(organization.slug), values),
    onSuccess: async ({ data }: { data: { data: Organization } }) => {
      const updated = data.data
      reset(updated)
      cache.setQueryData(session.queryKey, (current) => current && ({
        ...current,
        organizations: current.organizations.map((item) =>
          item.id === updated.id ? { ...item, ...updated } : item,
        ),
      }))
      if (updated.slug !== organization.slug) {
        navigate('/o/' + encodeURIComponent(updated.slug), { replace: true })
      }
      await Promise.all([
        cache.invalidateQueries(session),
        cache.invalidateQueries({ queryKey: ['organizations', updated.slug], exact: true }),
      ])
    },
  })

  return (
    <form onSubmit={handleSubmit((values) => save.mutate(values))}>
      <h3>Editar instituição</h3>
      <fieldset disabled={save.isPending}>
        <label>Nome <input required maxLength={255} {...register('name')} /></label>
        {errorMessage(save.error, 'name') && <p role="alert">{errorMessage(save.error, 'name')}</p>}
        <label>Slug <input required maxLength={255} pattern="[a-z0-9]+(?:-[a-z0-9]+)*" {...register('slug')} /></label>
        {errorMessage(save.error, 'slug') && <p role="alert">{errorMessage(save.error, 'slug')}</p>}
        <label>Tipo <select {...register('type')}>
          <option value="church">Igreja</option>
          <option value="company">Empresa</option>
          <option value="wedding">Casamento</option>
          <option value="other">Outro</option>
        </select></label>
        {errorMessage(save.error, 'type') && <p role="alert">{errorMessage(save.error, 'type')}</p>}
        <button>Salvar instituição</button>
      </fieldset>
      {save.isError && <p role="alert">{errorMessage(save.error)}</p>}
      {save.isSuccess && <p role="status">Instituição atualizada.</p>}
    </form>
  )
}
