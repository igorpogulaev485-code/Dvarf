import { Link } from 'react-router-dom'

export function LegalLine() {
  return (
    <p className="ui-legal">
      <Link to="/legal">Правовая информация</Link>
    </p>
  )
}
