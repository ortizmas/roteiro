import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import NavIcon, { type NavIconName } from './NavIcon'
import './sidebar.css'

export interface NavigationItem {
  to: string
  label: string
  icon: NavIconName
  current: boolean
}

interface WorkspaceNavigationProps {
  /** Nome acessível do <nav>, lido por leitores de tela. */
  label: string
  /** Título pequeno acima dos links (ex.: "Área de trabalho"). */
  sectionTitle: string
  items: NavigationItem[]
  /** Link opcional para voltar a uma tela anterior. */
  back?: { to: string; label: string }
  /** Bloco opcional que identifica o contexto (ex.: a instituição aberta). */
  context?: { title: string; subtitle: string; monogram: string }
}

const storageKey = 'roteiro:sidebar-collapsed'

// Hook próprio: guarda no localStorage se a barra está recolhida,
// para a preferência continuar valendo depois de recarregar a página.
function useCollapsedPreference() {
  // Passar uma função para o useState faz a leitura do localStorage
  // acontecer só na primeira renderização, e não em toda renderização.
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(storageKey) === 'true')

  useEffect(() => {
    localStorage.setItem(storageKey, String(collapsed))
  }, [collapsed])

  return [collapsed, setCollapsed] as const
}

export default function WorkspaceNavigation(props: WorkspaceNavigationProps) {
  const [collapsed, setCollapsed] = useCollapsedPreference()
  const drawer = useRef<HTMLDialogElement>(null)
  const currentItem = props.items.find((item) => item.current)

  return <>
    {/* Desktop e tablet: barra fixa à esquerda, que recolhe para só os ícones. */}
    <aside id="workspace-sidebar" className="sidebar" data-collapsed={collapsed}>
      <div className="sidebar-inner">
        {/* Só o ícone aparece; o aria-label dá o nome do botão para leitores de tela
            e o data-tooltip mostra a dica ao passar o mouse. */}
        <button type="button" className="sidebar-toggle"
          aria-label={collapsed ? 'Expandir menu' : 'Recolher menu'}
          data-tooltip={collapsed ? 'Expandir menu' : 'Recolher menu'}
          aria-controls="workspace-sidebar" aria-expanded={!collapsed}
          onClick={() => setCollapsed((value) => !value)}>
          <NavIcon name={collapsed ? 'expand' : 'collapse'} />
        </button>
        <SidebarContent {...props} />
      </div>
    </aside>

    {/* Celular: barra com botão que abre o menu por cima da tela. */}
    <div className="sidebar-mobilebar">
      <button type="button" className="sidebar-menu-button" aria-haspopup="dialog"
        onClick={() => drawer.current?.showModal()}>
        <NavIcon name="menu" />
        <span>Menu</span>
      </button>
      {currentItem && <span className="sidebar-mobile-current">
        <NavIcon name={currentItem.icon} size={18} />{currentItem.label}
      </span>}
    </div>
    <dialog ref={drawer} className="sidebar-drawer" aria-label={props.label}
      onClick={(event) => {
        // Fecha ao tocar no fundo escurecido (o próprio <dialog>) ou ao escolher um link.
        const target = event.target
        if (target === event.currentTarget || (target instanceof Element && target.closest('a'))) {
          drawer.current?.close()
        }
      }}>
      <div className="sidebar-inner">
        <button type="button" className="sidebar-close" onClick={() => drawer.current?.close()}>
          <NavIcon name="close" />
          <span>Fechar menu</span>
        </button>
        <SidebarContent {...props} />
      </div>
    </dialog>
  </>
}

// O mesmo conteúdo aparece na barra lateral e no menu do celular,
// por isso ele fica num componente separado em vez de ser escrito duas vezes.
function SidebarContent({ label, sectionTitle, items, back, context }: WorkspaceNavigationProps) {
  return <>
    {back && <Link to={back.to} className="sidebar-back" data-tooltip={back.label}>
      <NavIcon name="back" size={16} />
      <span className="sidebar-text">{back.label}</span>
    </Link>}

    {context && <div className="sidebar-context" title={context.title}>
      <span className="workspace-monogram" aria-hidden="true">{context.monogram}</span>
      <div className="sidebar-text">
        <strong>{context.title}</strong>
        <small>{context.subtitle}</small>
      </div>
    </div>}

    <nav aria-label={label} className="sidebar-nav">
      <span className="sidebar-section">{sectionTitle}</span>
      {items.map((item) => (
        <Link key={item.to} to={item.to} className="sidebar-link" data-tooltip={item.label}
          aria-current={item.current ? 'page' : undefined}>
          <NavIcon name={item.icon} />
          <span className="sidebar-text">{item.label}</span>
        </Link>
      ))}
    </nav>
  </>
}
