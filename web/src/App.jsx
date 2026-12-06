import { useState, useEffect, useCallback } from 'react';
import { Menu, X, LogOut } from 'lucide-react';
import Sidebar from './components/Sidebar';
import Toast from './components/Toast';
import Dictionary from './pages/Dictionary';
import DialectCorpus from './pages/DialectCorpus';
import WikiSubmissions from './pages/WikiSubmissions';
import PowerBIReport from './pages/PowerBIReport';
import Login from './pages/Login';
import { authService } from './services/authService';
import './index.css';

const SUBTITLES = {
  Dictionary: 'Manage dialect dictionary entries and paired cross-language translations',
  'Dialect Corpus': 'Manage colloquial canonicalization rules, contexts, and sentiment categories',
  'Wiki Moderation': 'Moderate community dialect submissions and promote verified terms to corpus',
  'Power BI': 'Interactive Business Intelligence dashboard',
};

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(() => authService.isAuthenticated());
  const [isCompact, setIsCompact] = useState(() => window.innerWidth <= 1024);
  const [isSidebarOpen, setIsSidebarOpen] = useState(() => window.innerWidth > 1024);
  const [activeTab, setActiveTab] = useState('Dictionary');
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const updateViewport = () => setIsCompact(window.innerWidth <= 1024);
    window.addEventListener('resize', updateViewport);
    return () => window.removeEventListener('resize', updateViewport);
  }, []);

  useEffect(() => {
    if (!isSidebarOpen || !isCompact) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') {
        setIsSidebarOpen(false);
        document.getElementById('admin-menu-toggle')?.focus();
      }
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [isSidebarOpen, isCompact]);

  const handleLogout = () => {
    authService.clearToken();
    setIsAuthenticated(false);
  };

  const handleLoginSuccess = () => {
    setIsAuthenticated(true);
    setActiveTab('Dictionary');
  };

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    if (isCompact) setIsSidebarOpen(false);
  };

  const renderActiveView = () => {
    switch (activeTab) {
      case 'Dictionary':
        return <Dictionary onToast={showToast} />;
      case 'Dialect Corpus':
        return <DialectCorpus onToast={showToast} />;
      case 'Wiki Moderation':
        return <WikiSubmissions onToast={showToast} onNavigate={handleTabChange} />;
      case 'Power BI':
        return <PowerBIReport />;
      default:
        return <Dictionary onToast={showToast} />;
    }
  };

  if (!isAuthenticated) {
    return <Login onLoginSuccess={handleLoginSuccess} />;
  }

  return (
    <div className="app-layout">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <button
        className={`hamburger-btn ${isSidebarOpen ? 'sidebar-open' : ''}`}
        id="admin-menu-toggle"
        aria-expanded={isSidebarOpen}
        aria-controls="admin-sidebar"
        onClick={() => setIsSidebarOpen(!isSidebarOpen)}
        aria-label={isSidebarOpen ? 'Close sidebar' : 'Open sidebar'}
      >
        {isSidebarOpen ? <X size={18} /> : <Menu size={18} />}
      </button>

      {isSidebarOpen && isCompact && (
        <div className="sidebar-overlay" onClick={() => setIsSidebarOpen(false)} />
      )}

      <Sidebar isOpen={isSidebarOpen} activeTab={activeTab} onTabChange={handleTabChange} />

      <div className={`main-viewport ${!isSidebarOpen || isCompact ? 'full-width' : ''}`}>
        <header className="navbar">
          <div className="navbar-left">
            <div>
              <h1 className="navbar-title">{activeTab}</h1>
              <div className="navbar-subtitle">{SUBTITLES[activeTab]}</div>
            </div>
          </div>
          <div className="navbar-right">
            <div className="navbar-date">
              <div className="date">
                {new Date().toLocaleDateString('en-US', {
                  weekday: 'short',
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })}
              </div>
            </div>
            <button
              id="admin-logout-btn"
              className="btn btn-secondary btn-sm"
              onClick={handleLogout}
              title="Sign Out"
            >
              <LogOut size={14} /> Logout
            </button>
          </div>
        </header>

        <main id="main-content" className="page-content">
          {renderActiveView()}
        </main>
      </div>

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}

export default App;
