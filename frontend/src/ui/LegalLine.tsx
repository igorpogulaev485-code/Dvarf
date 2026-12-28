import { Link } from 'react-router-dom'
import { LEGAL_CONTACT_EMAIL } from '../shared/brand/creed20'

export function LegalLine() {
  return (
    <p className="ui-legal">
      <Link to="/legal">Правовая информация</Link>
      <span aria-hidden="true"> · </span>
      <a href={`mailto:${LEGAL_CONTACT_EMAIL}`}>{LEGAL_CONTACT_EMAIL}</a>
    </p>
  )
}
