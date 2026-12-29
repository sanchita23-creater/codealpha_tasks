import { useState } from 'react'
import { Menu, X, RefreshCw } from 'lucide-react'

const NAV_ITEMS = [
  { href: '#workspace', index: '01', label: 'Workspace' },
  { href: '#screening', index: '02', label: 'Screening' },
  { href: '#analytics', index: '03', label: 'Telemetry' },
  { href: '#export', index: '04', label: 'Archive' },
]

export default function Navbar({ healthStatus, healthMessage, onRefreshHealth, activeSection }) {
  const [menuOpen, setMenuOpen] = useState(false)

  const statusMeta = {
    online: { label: 'API ONLINE', dotClass: 'is-online' },
    offline: { label: 'API OFFLINE', dotClass: 'is-offline' },
    checking: { label: 'CHECKING', dotClass: 'is-checking' },
  }[healthStatus] || { label: 'CHECKING', dotClass: 'is-checking' }

  const handleNavClick = () => {
    setMenuOpen(false)
  }

  return (
    <header className="masthead">
      <div className="masthead__inner container">
        <a href="#top" className="brand" aria-label="VisionTrack AI home">
          <span className="brand__mark" aria-hidden="true">
            <svg viewBox="0 0 28 28" width="24" height="24" fill="none">
              <path d="M2 9V2H9" stroke="currentColor" strokeWidth="1.75" />
              <path d="M19 2H26V9" stroke="currentColor" strokeWidth="1.75" />
              <path d="M26 19V26H19" stroke="currentColor" strokeWidth="1.75" />
              <path d="M9 26H2V19" stroke="currentColor" strokeWidth="1.75" />
              <rect x="9" y="9" width="10" height="10" stroke="var(--accent)" strokeWidth="1.5" />
              <circle cx="14" cy="14" r="2" fill="currentColor" />
            </svg>
          </span>
          <span className="brand__text">
            <span className="brand__name">VisionTrack AI</span>
            <span className="brand__sub">YOLOX-Nano · SORT</span>
          </span>
        </a>

        <nav className="masthead__nav" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className={`nav-link ${activeSection === item.href.slice(1) ? 'is-active' : ''}`}
            >
              <span className="nav-link__idx">{item.index}</span>
              <span>{item.label}</span>
            </a>
          ))}
        </nav>

        <div className="masthead__actions">
          <button
            type="button"
            className={`status-indicator ${statusMeta.dotClass}`}
            onClick={onRefreshHealth}
            title={healthMessage || 'Check FastAPI backend connection'}
            aria-label={`Backend status: ${statusMeta.label}. Click to re-check.`}
          >
            <span className="status-indicator__dot" aria-hidden="true" />
            <span className="status-indicator__label">{statusMeta.label}</span>
            <RefreshCw
              size={11}
              className={`status-indicator__refresh ${healthStatus === 'checking' ? 'is-spinning' : ''}`}
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            className="masthead__toggle"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-controls="mobile-nav"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          >
            {menuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav id="mobile-nav" className="mobile-nav" aria-label="Mobile navigation">
          <div className="container mobile-nav__inner">
            {NAV_ITEMS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="mobile-nav__link"
                onClick={handleNavClick}
              >
                <span className="nav-link__idx">{item.index}</span>
                <span>{item.label}</span>
              </a>
            ))}
          </div>
        </nav>
      )}
    </header>
  )
}

