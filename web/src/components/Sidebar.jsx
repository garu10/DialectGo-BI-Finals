import { useState, useEffect } from 'react';
import { BookOpen, Library, FileText, BarChart3 } from 'lucide-react';
import { authService } from '../services/authService';

const MENU = [
  { name: 'Dictionary', icon: <BookOpen size={18} strokeWidth={1.5} /> },
  { name: 'Dialect Corpus', icon: <Library size={18} strokeWidth={1.5} /> },
  { name: 'Wiki Moderation', icon: <FileText size={18} strokeWidth={1.5} /> },
  { name: 'Power BI', icon: <BarChart3 size={18} strokeWidth={1.5} /> },
];

const Sidebar = ({ isOpen, activeTab, onTabChange }) => {
  const [admin, setAdmin] = useState({ name: 'Admin', initials: 'AD', loading: true });

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const token = authService.getToken();
        if (!token) {
          setAdmin((prev) => ({ ...prev, loading: false }));
          return;
        }
        const apiBase = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
        const res = await fetch(`${apiBase}/api/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          setAdmin((prev) => ({ ...prev, loading: false }));
          return;
        }
        const result = await res.json();
        if (result.success && result.data) {
          const first = result.data.first_name || 'Admin';
          const last = result.data.last_name || '';
          setAdmin({
            name: `${first} ${last}`.trim(),
            initials: `${first.charAt(0)}${last.charAt(0) || 'A'}`.toUpperCase(),
            loading: false,
          });
        } else {
          setAdmin((prev) => ({ ...prev, loading: false }));
        }
      } catch {
        setAdmin((prev) => ({ ...prev, loading: false }));
      }
    };
    fetchProfile();
  }, []);

  return (
    <aside
      id="admin-sidebar"
      aria-label="Admin navigation"
      inert={!isOpen}
      className={`sidebar ${isOpen ? 'open' : 'hidden'}`}
    >
      <div className="sidebar-logo">
        <div className="brand-icon">DG</div>
        <div>
          <div className="brand-text">DialectGo</div>
          <div className="brand-sub">Language data workspace</div>
        </div>
      </div>

      <nav className="sidebar-nav" aria-label="Main navigation">
        <div className="nav-section-label">Workspaces</div>
        {MENU.map((item) => (
          <button
            key={item.name}
            className={`nav-item ${activeTab === item.name ? 'active' : ''}`}
            aria-current={activeTab === item.name ? 'page' : undefined}
            onClick={() => onTabChange(item.name)}
          >
            <span className="nav-icon">{item.icon}</span>
            {item.name}
          </button>
        ))}
      </nav>

      <div className="sidebar-footer">
        {admin.loading ? (
          <div
            className="loading-pulse"
            style={{ width: '100%', height: 38, borderRadius: 8, background: 'var(--bg-glass)' }}
          />
        ) : (
          <>
            <div className="admin-avatar">{admin.initials}</div>
            <div>
              <div className="admin-name">{admin.name}</div>
              <div className="admin-role">
                <span className="dot" />
                Administrator
              </div>
            </div>
          </>
        )}
      </div>
    </aside>
  );
};

export default Sidebar;
