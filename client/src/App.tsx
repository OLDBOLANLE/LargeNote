import { useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { api, ApiError } from './lib/api';
import type { User } from './lib/api';
import { useTheme, defaults } from './context/ThemeContext';
import LandingPage from './components/LandingPage';
import Workspace from './components/Workspace';
import AuthPage from './components/AuthPage';
import PublicPage from './components/PublicPages';
import ThemeControl from './components/ThemeControl';
function Application() {
  const [user, setUser] = useState<User | null>(null),
    [loading, setLoading] = useState(true);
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
    if (user?.id)
      api('/preferences', 'GET', undefined, c.signal)
        .then((r) => {
          if (!c.signal.aborted) applyPreferences(r.preferences);
        })
        .catch(() => {});
    return () => c.abort();
  }, [user?.id, applyPreferences]);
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
        {(['signin', 'signup', 'forgot-password', 'reset-password'] as const).map((mode) => (
          <Route key={mode} path={`/${mode}`} element={<AuthPage mode={mode} onLogin={login} />} />
        ))}
        {['features', 'about', 'faq', 'privacy', 'terms', 'contact'].map((kind) => (
          <Route key={kind} path={`/${kind}`} element={<PublicPage kind={kind} />} />
        ))}
        <Route path="/verify-email" element={<Navigate to="/signin" replace />} />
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
      <ThemeControl signedIn={!!user} />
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
