import { useRef, type ReactNode } from 'react'

export default function WorkspaceNavigation({ children }: { children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null)

  return <>
    <aside className="workspace-sidebar">{children}</aside>
    <div className="workspace-mobile-nav">
      <button type="button" aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>Menu de navegação</button>
      <dialog ref={dialog} className="workspace-drawer" aria-label="Menu de navegação"
        onClick={(event) => {
          if (event.target === event.currentTarget || (event.target instanceof Element && event.target.closest('a'))) {
            dialog.current?.close()
          }
        }}>
        <button type="button" onClick={() => dialog.current?.close()}>Fechar menu</button>
        {children}
      </dialog>
    </div>
  </>
}
