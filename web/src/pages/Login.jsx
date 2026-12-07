import { useState } from 'react';
import { AlertCircle, BookOpen, Loader } from 'lucide-react';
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
    <main className="login-container">
      <div className="login-frame">
        <aside className="login-index" aria-label="DialectGo workspaces">
          <BookOpen size={24} strokeWidth={1.5} aria-hidden="true" />
          <div>
            <p className="login-wordmark">DialectGo</p>
            <p className="login-index-caption">Language data workspace</p>
          </div>
          <ul>
            <li>Dictionary &amp; translation pairs</li>
            <li>Dialect corpus</li>
            <li>Wiki moderation</li>
          </ul>
        </aside>
        <form className="login-card" onSubmit={(event) => {
          event.preventDefault();
          handleLogin();
        }} noValidate>
          <h1 className="login-title">Admin sign-in</h1>
          <p className="login-subtitle">Use your DialectGo administrator account</p>

          {error && (
            <div className="info-box danger" role="alert" style={{ marginBottom: 16 }}>
              <AlertCircle size={15} style={{ flexShrink: 0 }} />
              {error}
            </div>
          )}

          <div className="form-group">
            <label className="form-label" htmlFor="admin-email">Email address</label>
            <input
              id="admin-email"
              type="email"
              autoComplete="username"
              className="input"
              placeholder="admin@dialectgo.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="admin-password">Password</label>
            <input
              id="admin-password"
              type="password"
              autoComplete="current-password"
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <button
            id="admin-login-btn"
            className="btn btn-primary login-submit"
            type="submit"
            disabled={isLoading}
          >
            {isLoading ? (
              <>
                <Loader size={16} className="animate-spin" /> Signing in…
              </>
            ) : (
              'Sign in'
            )}
          </button>

        </form>
      </div>
    </main>
  );
};

export default Login;

