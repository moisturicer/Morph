import { useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'

interface Props {
  title: string
}

export default function Header({ title }: Props) {
  const navigate = useNavigate()
  return (
    <header className="page-header">
      <button onClick={() => navigate(-1)} aria-label="go back">
        <ArrowLeft size={20} />
      </button>
      <span>{title}</span>
    </header>
  )
}
