import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { Organization } from './organization'

export default function InstitutionCard({ organization }: { organization: Organization }) {
  const [missingPhoto, setMissingPhoto] = useState(false)
  const { name, active, slug } = organization
  const initials = name.trim().split(/\s+/).slice(0, 2).map((word) => word[0]).join('').toUpperCase()
  const path = encodeURIComponent(slug)

  return (
    <Link className="institution-card" to={'/o/' + path}>
      <div className="institution-cover" aria-hidden="true">
        <span>{initials}</span>
        {!missingPhoto && <img src={import.meta.env.BASE_URL + 'instituicoes/' + path + '.webp'} alt=""
          loading="lazy" onError={() => setMissingPhoto(true)} />}
      </div>
      <div className="institution-card-body">
        <strong>{name}</strong>
        <span className="ui-badge" data-tone={active ? 'success' : 'neutral'}>{active ? 'Ativa' : 'Suspensa'}</span>
        <span className="institution-card-arrow" aria-hidden="true">→</span>
      </div>
    </Link>
  )
}
