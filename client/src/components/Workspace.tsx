import { useCallback, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { api, ApiError, message } from '../lib/api';
import type { User, Folder, Note } from '../lib/api';
import { cacheList, readList } from '../lib/offline';
import NotePanel from './NotePanel';
import Groups, { Invitations } from './Groups';
export default function Workspace({
  user,
  onLogout,
}: {
  user: User;
  onLogout: () => Promise<void>;
}) {
  const [folders, setFolders] = useState<Folder[]>([]),
    [notes, setNotes] = useState<Note[]>([]),
    [selected, setSelected] = useState('all'),
    [query, setQuery] = useState(''),
    [noteId, setNoteId] = useState<string | null>(null),
    [error, setError] = useState(''),
    [loading, setLoading] = useState(true),
    [refresh, setRefresh] = useState(0),
    [busy, setBusy] = useState(false);
  const reload = useCallback(() => setRefresh((n) => n + 1), []);
  useEffect(() => {
    const c = new AbortController();
    const timer = setTimeout(async () => {
      if (['groups', 'invitations', 'account'].includes(selected)) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setError('');
      try {
        const search = new URLSearchParams();
        if (query) search.set('q', query);
        if (['shared', 'trash'].includes(selected)) search.set('view', selected);
        else if (!['all'].includes(selected)) search.set('folderId', selected);
        const [f, n] = await Promise.all([
          api('/folders', 'GET', undefined, c.signal),
          api(`/notes?${search}`, 'GET', undefined, c.signal),
        ]);
        if (c.signal.aborted) return;
        setFolders(f.folders);
        setNotes(n.notes);
        if (selected === 'all' && !query)
          cacheList(user.id, { folders: f.folders, notes: n.notes });
      } catch (e) {
        if (c.signal.aborted) return;
        if (e instanceof ApiError) {
          setError(message(e));
        } else {
          const cached = readList(user.id);
          if (cached) {
            setFolders(cached.folders);
            setNotes(
              cached.notes.filter(
                (n: Note) =>
                  (selected === 'all' ||
                    (selected === 'unfiled' && !n.folderId) ||
                    n.folderId === selected) &&
                  `${n.title} ${n.content}`.toLowerCase().includes(query.toLowerCase()),
              ),
            );
            setError(
              'Offline — showing the last cached personal workspace. Some views may be incomplete.',
            );
          } else setError('Reconnect to load your workspace for the first time.');
        }
      } finally {
        if (!c.signal.aborted) setLoading(false);
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      c.abort();
    };
  }, [selected, query, refresh, user.id]);
  useEffect(() => {
    const s = io();
    s.on('access:changed', reload);
    window.addEventListener('focus', reload);
    const poll = window.setInterval(reload, 15000);
    return () => {
      s.disconnect();
      window.removeEventListener('focus', reload);
      window.clearInterval(poll);
    };
  }, [reload]);
  async function create(kind: 'note' | 'folder') {
    const name = prompt(kind === 'note' ? 'Note title' : 'Folder name');
    if (!name?.trim()) return;
    setBusy(true);
    try {
      if (kind === 'note') {
        const r = await api('/notes', 'POST', {
          title: name.trim(),
          content: '<p></p>',
          format: 'html',
          folderId: folders.some((f) => f.id === selected) ? selected : null,
        });
        setNoteId(r.note.id);
      } else {
        await api('/folders', 'POST', { name: name.trim() });
        reload();
      }
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  async function folderAction(folder: Folder, remove = false) {
    const name = remove ? undefined : prompt('New folder name', folder.name);
    if (remove && !confirm('Delete this folder? Its notes will remain in Unfiled Notes.')) return;
    if (!remove && !name?.trim()) return;
    setBusy(true);
    try {
      await api(
        `/folders/${folder.id}`,
        remove ? 'DELETE' : 'PATCH',
        remove ? undefined : { name: name!.trim() },
      );
      if (remove && selected === folder.id) setSelected('unfiled');
      reload();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  if (noteId)
    return (
      <NotePanel
        key={noteId}
        id={noteId}
        user={user}
        folders={folders}
        onClose={() => {
          setNoteId(null);
          reload();
        }}
      />
    );
  const title =
    selected === 'all'
      ? 'All notes'
      : selected === 'unfiled'
        ? 'Unfiled notes'
        : selected === 'shared'
          ? 'Shared with me'
          : selected === 'trash'
            ? 'Trash'
            : (folders.find((f) => f.id === selected)?.name ?? 'Workspace');
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a href="/" className="brand">
          LARGENOTE
        </a>
        <p className="muted">{user.username ?? user.email}</p>
        <button disabled={busy} onClick={() => void create('note')}>
          New note
        </button>
        <nav aria-label="Workspace views">
          {[
            ['all', 'All notes'],
            ['unfiled', 'Unfiled notes'],
            ['shared', 'Shared with me'],
            ['groups', 'Groups & chat'],
            ['invitations', 'Invitations'],
            ['trash', 'Trash'],
            ['account', 'Account'],
          ].map(([id, label]) => (
            <button
              className={selected === id ? 'active' : 'ghost'}
              key={id}
              onClick={() => {
                setSelected(id);
                setQuery('');
              }}
            >
              {label}
            </button>
          ))}
        </nav>
        <div className="row spread">
          <h3>Folders</h3>
          <button className="ghost" disabled={busy} onClick={() => void create('folder')}>
            Add
          </button>
        </div>
        {folders.map((f) => (
          <div className="folder-row" key={f.id}>
            <button
              className={selected === f.id ? 'active' : 'ghost'}
              onClick={() => setSelected(f.id)}
            >
              {f.name}
            </button>
            <div className="row">
              <button
                className="tiny secondary"
                disabled={busy}
                aria-label={`Rename ${f.name}`}
                onClick={() => void folderAction(f)}
              >
                Rename
              </button>
              <button
                className="tiny danger"
                disabled={busy}
                aria-label={`Delete ${f.name}`}
                onClick={() => void folderAction(f, true)}
              >
                Delete
              </button>
            </div>
          </div>
        ))}
        <button
          className="secondary"
          onClick={() => void onLogout().catch((e) => setError(message(e)))}
        >
          Log out
        </button>
      </aside>
      <main className="workspace-main">
        {error && (
          <p role="alert" className="alert">
            {error}
          </p>
        )}
        {selected === 'groups' ? (
          <Groups user={user} onOpenNote={setNoteId} />
        ) : selected === 'invitations' ? (
          <Invitations onChanged={reload} />
        ) : selected === 'account' ? (
          <Account user={user} onLogout={onLogout} />
        ) : (
          <section className="page">
            <div className="row spread wrap">
              <div>
                <p className="eyebrow">Your space to think</p>
                <h1>{title}</h1>
              </div>
              <span className="badge">{notes.length} notes</span>
            </div>
            <div className="row">
              <input
                aria-label="Search notes"
                type="search"
                placeholder="Search titles and content…"
                value={query}
                maxLength={200}
                onChange={(e) => setQuery(e.target.value)}
              />
              <button className="secondary" onClick={reload}>
                Refresh
              </button>
            </div>
            {selected === 'trash' && (
              <p className="muted">
                Trashed notes remain here until restored or permanently deleted. Sharing is disabled
                while a note is in Trash.
              </p>
            )}
            {loading ? (
              <p role="status">Loading…</p>
            ) : notes.length ? (
              <ul className="note-grid">
                {notes.map((n) => (
                  <li key={n.id}>
                    <button className="note-card" onClick={() => setNoteId(n.id)}>
                      <span className="badge">
                        {n.owner
                          ? 'Personal'
                          : n.noteAccess === 'suggest'
                            ? 'Can suggest edits'
                            : 'Read only'}
                      </span>
                      <h2>{n.title}</h2>
                      <p>{n.content.replace(/<[^>]*>/g, ' ').slice(0, 160) || 'A fresh page.'}</p>
                      <time>{new Date(n.updatedAt).toLocaleString()}</time>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="empty">
                <h2>{query ? 'No matching notes' : 'A little space for your next idea'}</h2>
                <p>Create a note, choose another view, or accept a shared-note invitation.</p>
                <button onClick={() => void create('note')}>Create a note</button>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
function Account({ user, onLogout }: { user: User; onLogout: () => Promise<void> }) {
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  return (
    <section className="page">
      <h1>Your account</h1>
      <div className="panel">
        <p>Username: {user.username ?? 'Not set on this older account'}</p>
        <p>Email: {user.email}</p>
        <a href="/forgot-password">Reset your password</a>
      </div>
      <section className="panel">
        <h2>Before deleting your account</h2>
        <p>
          Notify collaborators in their discussions. Transfer each shared note and owned group to an
          existing collaborator, or explicitly delete it. The server blocks account deletion until
          these ownership responsibilities are resolved.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!confirm('Permanently delete your account and private notes?')) return;
            setBusy(true);
            setError('');
            void api('/auth/account', 'DELETE', {
              password: new FormData(e.currentTarget).get('password'),
            })
              .then(async () => {
                try {
                  await onLogout();
                } catch {}
                localStorage.removeItem('largenote-last-user');
                location.href = '/';
              })
              .catch((e) => setError(message(e)))
              .finally(() => setBusy(false));
          }}
        >
          <label>
            Confirm your password
            <input type="password" name="password" required autoComplete="current-password" />
          </label>
          <button
            type="button"
            className="secondary"
            disabled={busy}
            onClick={(e) => {
              const password = new FormData(e.currentTarget.form!).get('password');
              setBusy(true);
              void api('/auth/account-deletion-request', 'POST', { password })
                .then((r) => setError(r.message))
                .catch((e) => setError(message(e)))
                .finally(() => setBusy(false));
            }}
          >
            Request deletion and notify collaborators
          </button>
          <button className="danger" disabled={busy}>
            Delete my account
          </button>
        </form>
        {error && <p role="alert">{error}</p>}
      </section>
    </section>
  );
}
