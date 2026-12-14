import { useEffect } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useStore } from '../store'
import { ROLE_LABEL } from './ui'

export function Layout() {
  const { currentUser, signOut } = useStore()
  const { pathname } = useLocation()
  const inClass = /^\/(classes|assignments|submissions)\//.test(pathname)
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  if (!currentUser) return null
  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar-inner">
          <NavLink to="/" className="brand">
            <span className="brand-mark">AIE</span>
            <span className="brand-name">Essay Review</span>
          </NavLink>
          <nav className="nav">
            <NavLink to="/" className={({ isActive }) => (isActive || inClass ? 'active' : '')} end>
              Classes
            </NavLink>
            <NavLink to="/how-scores-work">How scores work</NavLink>
            {currentUser.role === 'admin' && <NavLink to="/admin">Faculty access</NavLink>}
          </nav>
          <div className="user">
            <span className="avatar" aria-hidden>
              {initials(currentUser.name)}
            </span>
            <span className="user-name">
              {currentUser.name}
              <small>{ROLE_LABEL[currentUser.role]}</small>
            </span>
            <button className="btn btn-ghost btn-sm" onClick={signOut}>
              Sign out
            </button>
          </div>
        </div>
      </header>
      <main className="main">
        <Outlet />
      </main>
      <footer className="footer">
        Mock MVP · detection results are simulated and stored only in this browser.
      </footer>
    </div>
  )
}

export function initials(name: string) {
  return name
    .replace(/^(dr|prof)\.?\s+/i, '')
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
}
