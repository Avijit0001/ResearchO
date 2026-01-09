import { Link, useLocation } from 'react-router-dom';
import { useApp } from '../contexts/AppContext';
import './Header.css';

function Header() {
  const location = useLocation();
  const { actions } = useApp();

  const handleNavClick = (section) => {
    actions.setActiveSection(section);
  };

  const isActive = (path) => location.pathname === path;

  return (
    <header className="header">
      <div className="header-container">
        <Link to="/" className="logo-link" onClick={() => handleNavClick('home')}>
          <div className="logo">
            <svg width="40" height="40" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
              <rect width="40" height="40" rx="8" fill="url(#gradient)" />
              <path d="M12 20L18 26L28 14" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              <defs>
                <linearGradient id="gradient" x1="0" y1="0" x2="40" y2="40">
                  <stop offset="0%" stopColor="#6366f1" />
                  <stop offset="100%" stopColor="#8b5cf6" />
                </linearGradient>
              </defs>
            </svg>
            <span className="logo-text">ResearchO</span>
          </div>
        </Link>

        <nav className="nav-menu">
          <Link
            to="/"
            className={`nav-link ${isActive('/') ? 'active' : ''}`}
            onClick={() => handleNavClick('home')}
          >
            Home
          </Link>
          <Link
            to="/report"
            className={`nav-link ${isActive('/report') ? 'active' : ''}`}
            onClick={() => handleNavClick('report')}
          >
            Quick Report
          </Link>
          <Link
            to="/review"
            className={`nav-link ${isActive('/review') ? 'active' : ''}`}
            onClick={() => handleNavClick('review')}
          >
            Literature Review
          </Link>
          <Link
            to="/rag"
            className={`nav-link ${isActive('/rag') ? 'active' : ''}`}
            onClick={() => handleNavClick('rag')}
          >
            Ask My Files
          </Link>
          <Link
            to="/pptx"
            className={`nav-link ${isActive('/pptx') ? 'active' : ''}`}
            onClick={() => handleNavClick('pptx')}
          >
            Generate PPTX
          </Link>
        </nav>
      </div>
    </header>
  );
}

export default Header;

