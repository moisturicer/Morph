import { NavLink } from 'react-router-dom'
import { Home, Target, Swords, Search, User } from 'lucide-react'

const tabs = [
  { to: '/',            icon: Home,   label: 'today' },
  { to: '/goals',       icon: Target, label: 'goals' },
  { to: '/challenges',  icon: Swords, label: 'challenges' },
  { to: '/search',      icon: Search, label: 'search' },
  { to: '/profile',     icon: User,   label: 'profile' },
]

export default function BottomNav() {
  return (
    <nav className="bottom-nav">
      {tabs.map(({ to, icon: Icon, label }) => (
        <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => isActive ? 'active' : ''}>
          <Icon size={22} />
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  )
}
