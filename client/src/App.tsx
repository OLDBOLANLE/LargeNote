import { useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { api, ApiError, message } from './lib/api';
import type { User } from './lib/api';
import { useTheme, defaults } from './context/ThemeContext';
import LandingPage from './components/LandingPage';
import Workspace from './components/Workspace';
import AuthPage from './components/AuthPage';
import PublicPage from './components/PublicPages';
import ThemeControl from './components/ThemeControl';
function Application() {
  const [user, setUser] = useState<User | null>(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState('');
  const { applyPreferences } = useTheme();
  const navigate = useNavigate();
  const login = useCallback((u: User) => {
    setUser(u);
    try {
      localStorage.setItem('largenote-last-user', JSON.stringify(u));
    } catch {}
  }, []);
  useEffect(() => {
    const c = new AbortController();
    api('/auth/me', 'GET', undefined, c.signal)
      .then((r) => {
        if (!c.signal.aborted) login(r.user);
      })
      .catch((e) => {
        if (c.signal.aborted) return;
        if (!(e instanceof ApiError) && !navigator.onLine) {
          try {
            const cached = JSON.parse(localStorage.getItem('largenote-last-user') ?? 'null');
            if (cached?.id) setUser(cached);
          } catch {}
        }
      })
      .finally(() => {
        if (!c.signal.aborted) setLoading(false);
      });
    return () => c.abort();
  }, [login]);
  useEffect(() => {
    const c = new AbortController();
    if (user?.emailVerifiedAt)
      api('/preferences', 'GET', undefined, c.signal)
        .then((r) => {
          if (!c.signal.aborted) applyPreferences(r.preferences);
        })
        .catch(() => {});
    return () => c.abort();
  }, [user?.id, user?.emailVerifiedAt, applyPreferences]);
  async function logout() {
    await api('/auth/logout', 'POST');
    setUser(null);
    localStorage.removeItem('largenote-last-user');
    applyPreferences(defaults);
    navigate('/signin');
  }
  let workspace;
  if (loading)
    workspace = (
      <div className="page" role="status">
        Opening your workspace…
      </div>
    );
  else if (!user) workspace = <Navigate to="/signin" replace />;
  else if (!user.emailVerifiedAt)
    workspace = (
      <main className="auth-page">
        <section className="panel">
          <h1>Check your email</h1>
          <p>Verify {user.email} to open your workspace.</p>
          <p className="muted">
            Local development emails are written to server/.local-mail unless SMTP is configured.
          </p>
          <div className="row wrap">
            <button
              onClick={() =>
                void api('/auth/resend-verification', 'POST', { email: user.email })
                  .then((r) => setError(r.message))
                  .catch((e) => setError(message(e)))
              }
            >
              Resend verification
            </button>
            <button
              className="secondary"
              onClick={() =>
                void api('/auth/me')
                  .then((r) => login(r.user))
                  .catch((e) => setError(message(e)))
              }
            >
              I have verified
            </button>
            <button
              className="secondary"
              onClick={() => void logout().catch((e) => setError(message(e)))}
            >
              Log out
            </button>
          </div>
          <p role="status">{error}</p>
        </section>
      </main>
    );
  else workspace = <Workspace user={user} onLogout={logout} />;
  return (
    <>
      <Routes>
        <Route
          path="/"
          element={
            <LandingPage
              onSignIn={() => navigate('/signin')}
              onRegister={() => navigate('/signup')}
            />
          }
        />
        {(['signin', 'signup', 'forgot-password', 'reset-password', 'verify-email'] as const).map(
          (mode) => (
            <Route
              key={mode}
              path={`/${mode}`}
              element={<AuthPage mode={mode} onLogin={login} />}
            />
          ),
        )}
        {['features', 'about', 'faq', 'privacy', 'terms', 'contact'].map((kind) => (
          <Route key={kind} path={`/${kind}`} element={<PublicPage kind={kind} />} />
        ))}
        <Route path="/app" element={workspace} />
        <Route
          path="*"
          element={
            <main className="page">
              <h1>Page not found</h1>
              <Link to="/">Return home</Link>
            </main>
          }
        />
      </Routes>
      <ThemeControl signedIn={!!user?.emailVerifiedAt} />
    </>
  );
}
export default function App() {
  return (
    <BrowserRouter>
      <Application />
    </BrowserRouter>
  );
}
