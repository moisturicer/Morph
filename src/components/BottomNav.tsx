import { NavLink } from 'react-router-dom'
import { Home, Target, Swords, Search, User } from 'lucide-react'

const tabs = [
  { to: '/',            icon: Home,   label: 'Today' },
  { to: '/goals',       icon: Target, label: 'Goals' },
  { to: '/challenges',  icon: Swords, label: 'Challenges' },
  { to: '/search',      icon: Search, label: 'Search' },
  { to: '/profile',     icon: User,   label: 'Profile' },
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
