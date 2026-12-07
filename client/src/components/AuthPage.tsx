import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api, message } from '../lib/api';
import type { User } from '../lib/api';
import { PublicLayout } from './PublicPages';
export default function AuthPage({
  mode,
  onLogin,
}: {
  mode: 'signin' | 'signup' | 'forgot-password' | 'reset-password' | 'verify-email';
  onLogin: (user: User) => void;
}) {
  const [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [busy, setBusy] = useState(false);
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const headings = {
    signin: 'Welcome back.',
    signup: 'Make room for your ideas.',
    'forgot-password': 'Forgot your password?',
    'reset-password': 'Choose a new password.',
    'verify-email': 'Verify your email.',
  };
  return (
    <PublicLayout>
      <main className="auth-page">
        <section className="auth-card panel">
          <p className="eyebrow">Your LARGENOTE account</p>
          <h1>{headings[mode]}</h1>
          <p className="muted">
            {mode === 'signup'
              ? 'Private notes. Selected sharing. A space that feels like yours.'
              : mode === 'verify-email'
                ? 'Confirm this email link to activate your workspace.'
                : 'A little space for your next thought.'}
          </p>
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setError('');
              setNotice('');
              const data = Object.fromEntries(new FormData(e.currentTarget));
              try {
                const path = mode === 'signin' ? 'login' : mode === 'signup' ? 'register' : mode;
                const r = await api(`/auth/${path}`, 'POST', {
                  ...data,
                  ...(['reset-password', 'verify-email'].includes(mode)
                    ? { token: params.get('token') ?? '' }
                    : {}),
                });
                if (mode === 'signin') {
                  onLogin(r.user);
                  navigate('/app');
                } else if (mode === 'signup') {
                  setNotice(r.message);
                  navigate('/signin', { state: { registered: true } });
                } else {
                  setNotice(r.message);
                }
              } catch (e) {
                setError(message(e));
              } finally {
                setBusy(false);
              }
            }}
          >
            {['signin', 'signup', 'forgot-password'].includes(mode) && (
              <label>
                Email
                <input type="email" name="email" required autoComplete="email" maxLength={254} />
              </label>
            )}
            {mode === 'signup' && (
              <>
                <label>
                  Username
                  <input
                    name="username"
                    required
                    minLength={3}
                    maxLength={30}
                    pattern="[A-Za-z0-9_]+"
                    autoComplete="username"
                    autoCapitalize="none"
                  />
                  <span className="hint">
                    Unique, 3–30 letters, numbers or underscores. Stored in lowercase.
                  </span>
                </label>
                <label>
                  Phone number
                  <input
                    name="phoneNumber"
                    type="tel"
                    required
                    pattern="[+][1-9][0-9]{7,14}"
                    placeholder="+2348012345678"
                    autoComplete="tel"
                  />
                  <span className="hint">
                    International format without spaces. No SMS verification.
                  </span>
                </label>
              </>
            )}
            {['signin', 'signup', 'reset-password'].includes(mode) && (
              <label>
                Password
                <input
                  type="password"
                  name="password"
                  required
                  minLength={mode === 'signin' ? 1 : 5}
                  maxLength={128}
                  autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                />
                {mode !== 'signin' && (
                  <span className="hint">
                    At least 5 characters. Longer passphrases are encouraged.
                  </span>
                )}
              </label>
            )}
            <button disabled={busy}>
              {busy
                ? 'Please wait…'
                : mode === 'signin'
                  ? 'Sign in'
                  : mode === 'signup'
                    ? 'Create account'
                    : mode === 'forgot-password'
                      ? 'Send recovery email'
                      : mode === 'reset-password'
                        ? 'Change password'
                        : 'Verify email'}
            </button>
          </form>
          {error && (
            <p className="alert" role="alert">
              {error}
            </p>
          )}
          {notice && (
            <p className="notice" role="status">
              {notice}
            </p>
          )}
          {mode === 'signin' && (
            <>
              <p className="notice">New account? Verify your email before opening the workspace.</p>
              <Link to="/forgot-password">Forgot password?</Link>
              <p>
                <Link to="/signup">Create an account</Link>
              </p>
            </>
          )}
          {mode === 'signup' && (
            <p>
              <Link to="/signin">Already registered? Sign in</Link>
            </p>
          )}
          {mode === 'verify-email' && (
            <p>
              <Link to="/signin">Continue to sign in</Link>
            </p>
          )}
        </section>
      </main>
    </PublicLayout>
  );
}
