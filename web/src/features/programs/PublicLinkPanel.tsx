import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { errorMessage } from '../organizations/management'
import { publicProgramLink, regeneratePublicLink, revokePublicLink } from './api'
import type { Program } from './program'

// Link público somente leitura. Todos os membros veem o link; só admin e editor geram, trocam ou desativam.
export default function PublicLinkPanel({ program, programUrl, canEdit, onChanged }: {
  program: Program; programUrl: string; canEdit: boolean; onChanged: () => Promise<unknown>
}) {
  const [copied, setCopied] = useState(false)
  // Uma única mutation para as duas ações: o parâmetro diz qual rota chamar.
  const change = useMutation({
    mutationFn: (action: 'regenerate' | 'revoke') =>
      action === 'regenerate' ? regeneratePublicLink(programUrl) : revokePublicLink(programUrl),
    // Recarregar o detalhe faz o novo public_token aparecer na tela.
    onSuccess: async () => {
      setCopied(false)
      await onChanged()
    },
  })
  const link = program.public_token ? publicProgramLink(program.public_token) : undefined

  if (!link && !canEdit) return null

  return <div className="program-public-link">
    <h5>Link público</h5>
    {link ? <>
      <input readOnly value={link} aria-label="Link público do programa" onFocus={(event) => event.target.select()} />
      {program.status !== 'published' &&
        <p className="program-public-warning">O link só mostra o programa quando ele estiver publicado.</p>}
    </> : <p>Gere um link para qualquer pessoa ver o programa, sem precisar entrar no sistema.</p>}
    <div className="member-role-actions">
      {link && <button type="button" onClick={async () => setCopied(await copy(link))}>Copiar link</button>}
      {link && <a href={link} target="_blank" rel="noreferrer">Abrir</a>}
      {canEdit && <button type="button" disabled={change.isPending} onClick={() => {
        // Regenerar quebra o link já enviado, então pedimos confirmação.
        if (!link || window.confirm('O link atual vai parar de funcionar. Gerar um novo link?')) change.mutate('regenerate')
      }}>{link ? 'Gerar novo link' : 'Gerar link público'}</button>}
      {canEdit && link && <button type="button" disabled={change.isPending} onClick={() => {
        if (window.confirm('Desativar o link público? Quem tiver o link não verá mais o programa.')) change.mutate('revoke')
      }}>Desativar link</button>}
    </div>
    {copied && <p role="status">Link copiado.</p>}
    {change.isError && <p role="alert">{errorMessage(change.error)}</p>}
  </div>
}

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}
