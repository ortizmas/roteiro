import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import NavIcon, { type NavIconName } from './NavIcon'
import './page-header.css'

/** Um passo da trilha ("Instituições / Igreja X"). Sem `to`, é a página atual. */
export interface Crumb {
  label: string
  to?: string
}

interface PageHeaderProps {
  title: string
  /** Frase curta que explica a página. Fica numa linha só e é cortada com "…" se faltar espaço. */
  description?: string
  /** Mesmo ícone do item do menu lateral, para ligar visualmente o menu à página. */
  icon?: NavIconName
  breadcrumb?: Crumb[]
  /** Botões opcionais alinhados à direita do título. */
  actions?: ReactNode
  /** id do <h1>, para a seção usar em aria-labelledby. */
  titleId?: string
}

// Cabeçalho padrão de todas as páginas do painel.
// Fica num componente só para que toda página tenha o mesmo tamanho e visual;
// quem usa só informa o conteúdo (título, ícone, trilha), nunca o estilo.
export default function PageHeader({ title, description, icon, breadcrumb, actions, titleId }: PageHeaderProps) {
  return (
    <header className="page-header">
      {icon && <span className="page-header-icon"><NavIcon name={icon} size={18} /></span>}
      <div className="page-header-text">
        {breadcrumb && breadcrumb.length > 0 && (
          <nav aria-label="Você está em" className="page-header-trail">
            <ol>
              {breadcrumb.map((crumb) => (
                <li key={crumb.label}>
                  {crumb.to ? <Link to={crumb.to}>{crumb.label}</Link> : <span aria-current="page">{crumb.label}</span>}
                </li>
              ))}
            </ol>
          </nav>
        )}
        <h1 id={titleId}>{title}</h1>
        {/* O title mostra o texto inteiro ao passar o mouse quando ele é cortado. */}
        {description && <p title={description}>{description}</p>}
      </div>
      {actions && <div className="page-header-actions">{actions}</div>}
    </header>
  )
}
