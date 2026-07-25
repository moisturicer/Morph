import { NavLink, useNavigate } from 'react-router-dom'
import { CheckSquare, Target, Swords, User, Plus } from 'lucide-react'

const LEFT_TABS  = [
  { to: '/',       icon: CheckSquare, label: 'Tasks' },
  { to: '/goals',  icon: Target,      label: 'Goals' },
]
const RIGHT_TABS = [
  { to: '/challenges', icon: Swords, label: 'Challenges' },
  { to: '/profile',    icon: User,   label: 'Profile' },
]

export default function BottomNav() {
  const navigate = useNavigate()
  return (
    <nav className="bottom-nav">
      {LEFT_TABS.map(({ to, icon: Icon, label }) => (
        <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => isActive ? 'active' : ''}>
          <Icon size={22} />
          <span>{label}</span>
        </NavLink>
      ))}
      <button className="nav-plus" onClick={() => navigate('/add')} aria-label="Add task or goal">
        <Plus size={26} />
      </button>
      {RIGHT_TABS.map(({ to, icon: Icon, label }) => (
        <NavLink key={to} to={to} className={({ isActive }) => isActive ? 'active' : ''}>
          <Icon size={22} />
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  )
}
