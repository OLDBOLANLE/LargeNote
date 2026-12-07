import { useState } from 'react';
import { useTheme, defaults } from '../context/ThemeContext';
import { api, message } from '../lib/api';
import type { Preferences } from '../lib/api';
export default function ThemeControl({ signedIn = false }: { signedIn?: boolean }) {
  const { preferences, applyPreferences } = useTheme();
  const [open, setOpen] = useState(false),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState('');
  async function save(p: Preferences) {
    setBusy(true);
    setNotice('');
    try {
      if (signedIn) await api('/preferences', 'PATCH', p);
      applyPreferences(p);
      setNotice(signedIn ? 'Saved to your account' : 'Saved in this browser');
    } catch (e) {
      setNotice(message(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="theme-widget">
      <button className="secondary" onClick={() => setOpen(!open)} aria-expanded={open}>
        Appearance
      </button>
      {open && (
        <section className="theme-panel panel">
          <h2>Make it yours</h2>
          <p className="muted">Changes preview immediately. Save to keep them.</p>
          <label>
            Mode
            <select
              value={preferences.themeMode}
              onChange={(e) =>
                applyPreferences({
                  ...preferences,
                  themeMode: e.target.value as Preferences['themeMode'],
                })
              }
            >
              <option value="dark">Dark</option>
              <option value="light">Light</option>
              <option value="system">System</option>
            </select>
          </label>
          {(['darkBackground', 'lightBackground', 'accentColor'] as const).map((k) => (
            <label className="row spread" key={k}>
              {k === 'darkBackground'
                ? 'Dark background'
                : k === 'lightBackground'
                  ? 'Light background'
                  : 'Accent'}
              <input
                type="color"
                value={preferences[k]}
                onChange={(e) => applyPreferences({ ...preferences, [k]: e.target.value })}
              />
            </label>
          ))}
          <div className="row">
            <button disabled={busy} onClick={() => void save(preferences)}>
              Save
            </button>
            <button className="secondary" disabled={busy} onClick={() => void save(defaults)}>
              Reset
            </button>
          </div>
          <p role="status">{notice}</p>
        </section>
      )}
    </div>
  );
}
