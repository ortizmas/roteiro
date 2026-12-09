import { useEffect, useRef, useState } from 'react'
import ActionIcon from './ActionIcon'
import ExportProgramPanel from './ExportProgramPanel'
import NotificationsPanel from './NotificationsPanel'
import PublicLinkPanel from './PublicLinkPanel'
import type { Program } from './program'

// Botão "Compartilhar" que abre um menu flutuante com a exportação (WhatsApp e PDF), o link público
// e o aviso por e-mail aos responsáveis.
// O conteúdo só existe na tela enquanto o menu está aberto, então a barra do programa fica em uma linha.
export default function ShareMenu({ program, programUrl, canEdit, onChanged }: {
  program: Program; programUrl: string; canEdit: boolean; onChanged: () => Promise<unknown>
}) {
  const [open, setOpen] = useState(false)
  // useRef guarda uma referência ao elemento do DOM sem causar nova renderização.
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)

  // Enquanto o menu está aberto, escutamos cliques fora dele e a tecla Esc para fechá-lo.
  // A função devolvida pelo useEffect remove os ouvintes quando o menu fecha (ou o componente sai da tela).
  useEffect(() => {
    if (!open) return
    function onPointerDown(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false)
        trigger.current?.focus() // devolve o foco ao botão, importante para quem usa teclado
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return <div className="share-menu" ref={root}>
    <button type="button" ref={trigger} className="share-menu-trigger" aria-expanded={open} aria-controls="share-menu-panel"
      onClick={() => setOpen(!open)}>
      <ActionIcon name="share" /> Compartilhar <ActionIcon name="down" />
    </button>
    {open && <div className="share-menu-panel" id="share-menu-panel" role="group" aria-label="Compartilhar programa">
      <ExportProgramPanel program={program} programUrl={programUrl} />
      <PublicLinkPanel program={program} programUrl={programUrl} canEdit={canEdit} onChanged={onChanged} />
      <NotificationsPanel program={program} programUrl={programUrl} canEdit={canEdit} />
    </div>}
  </div>
}
