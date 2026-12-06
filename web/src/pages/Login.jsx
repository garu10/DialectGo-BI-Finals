import { useState } from 'react';
import { LogIn, AlertCircle, Loader } from 'lucide-react';
import { authService } from '../services/authService';

const Login = ({ onLoginSuccess }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  async function handleLogin() {
    if (isLoading) return;
    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }
    try {
      setIsLoading(true);
      setError(null);

      const apiBase = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
      const response = await fetch(`${apiBase}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      });

      const data = await response.json().catch(() => {
        throw new Error('The login server returned an unexpected response. Check the API connection.');
      });

      if (!response.ok) {
        throw new Error(data.message || 'Login failed.');
      }

      const token = data.token || data.data?.token;
      if (!token || typeof token !== 'string') {
        throw new Error('The login server did not return a session. Please try again.');
      }
      authService.setToken(token);
      onLoginSuccess();
    } catch (err) {
      setError(
        err instanceof TypeError
          ? 'Unable to reach the login server. Check your connection and try again.'
          : err.message
      );
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="login-container">
      <div className="login-card">
        <div className="login-logo">DG</div>
        <h1 className="login-title">DialectGo BI Admin</h1>
        <p className="login-subtitle">Sign in to manage DialectGo data in MySQL</p>

        {error && (
          <div className="info-box danger" role="alert" style={{ marginBottom: 16 }}>
            <AlertCircle size={15} style={{ flexShrink: 0 }} />
            {error}
          </div>
        )}

        <div className="form-group">
          <label className="form-label" htmlFor="admin-email">Email Address</label>
          <input
            id="admin-email"
            type="email"
            autoComplete="username"
            className="input"
            placeholder="admin@dialectgo.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="admin-password">Password</label>
          <input
            id="admin-password"
            type="password"
            autoComplete="current-password"
            className="input"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
          />
        </div>

        <button
          id="admin-login-btn"
          className="btn btn-primary"
          onClick={handleLogin}
          disabled={isLoading}
          style={{
            width: '100%',
            justifyContent: 'center',
            padding: '12px',
            marginTop: 8,
            fontSize: '0.9rem',
            opacity: isLoading ? 0.75 : 1,
          }}
        >
          {isLoading ? (
            <>
              <Loader size={16} className="animate-spin" /> Signing in…
            </>
          ) : (
            <>
              <LogIn size={16} /> Sign In
            </>
          )}
        </button>

        <p style={{ textAlign: 'center', marginTop: 20, fontSize: '0.76rem', color: 'var(--text-muted)' }}>
          DialectGo BI — Administrator access only
        </p>
      </div>
    </div>
  );
};

export default Login;

