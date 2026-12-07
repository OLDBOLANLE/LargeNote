import { useCallback, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { api, ApiError, message, plainToHtml, textFromHtml, download } from '../lib/api';
import type { Folder, Note, User } from '../lib/api';
import { cacheNote, cachedNote, saveDraft, readDraft, clearDraft } from '../lib/offline';
import RichEditor from './RichEditor';
import Chat from './Chat';
function Permissions({ item, onSave }: { item: any; onSave: (data: unknown) => Promise<unknown> }) {
  const [noteAccess, setNoteAccess] = useState(item.noteAccess),
    [chatAccess, setChatAccess] = useState(item.chatAccess);
  return (
    <div className="member row wrap">
      <span>
        {item.user.username ?? item.user.email}
        {item.revoked ? ' (revoked)' : ''}
      </span>
      <select
        aria-label="Note permission"
        value={noteAccess}
        onChange={(e) => setNoteAccess(e.target.value)}
      >
        <option value="read">Read note</option>
        <option value="suggest">Suggest edits</option>
      </select>
      <select
        aria-label="Chat permission"
        value={chatAccess}
        onChange={(e) => setChatAccess(e.target.value)}
      >
        <option value="none">No chat</option>
        <option value="read">Read chat</option>
        <option value="post">Post in chat</option>
      </select>
      <button
        className="secondary"
        onClick={() => void onSave({ noteAccess, chatAccess, revoked: false })}
      >
        Apply
      </button>
      <button
        className="danger"
        onClick={() => void onSave({ noteAccess, chatAccess, revoked: true })}
      >
        Revoke
      </button>
    </div>
  );
}
export default function NotePanel({
  id,
  user,
  folders,
  onClose,
}: {
  id: string;
  user: User;
  folders: Folder[];
  onClose: () => void;
}) {
  const [note, setNote] = useState<Note | null>(null),
    [title, setTitle] = useState(''),
    [content, setContent] = useState(''),
    [folderId, setFolderId] = useState<string | null>(null),
    [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(true),
    [online, setOnline] = useState(navigator.onLine),
    [conflict, setConflict] = useState(false),
    [latest, setLatest] = useState<Note | null>(null),
    [tab, setTab] = useState('write'),
    [tools, setTools] = useState<any>(null),
    [refresh, setRefresh] = useState(0),
    [groups, setGroups] = useState<any[]>([]);
  const baseVersion = useRef(1);
  const saving = useRef(false),
    draftRef = useRef({ title, content, folderId });
  draftRef.current = { title, content, folderId };
  const owner = note?.owner ?? false,
    canEdit = !!note && !note.deletedAt && (owner || note.noteAccess === 'suggest');
  const dirty =
    !!note &&
    (title.trim() !== note.title ||
      content !== (note.format === 'html' ? note.content : plainToHtml(note.content)) ||
      folderId !== note.folderId);
  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const r = await api(`/notes/${id}`);
      cacheNote(user.id, r.note);
      setNote(r.note);
      const d = readDraft(user.id, id);
      baseVersion.current = d?.baseVersion ?? r.note.version;
      setTitle(d?.title ?? r.note.title);
      setContent(
        d?.content ?? (r.note.format === 'html' ? r.note.content : plainToHtml(r.note.content)),
      );
      setFolderId(d && d.folderId !== undefined ? d.folderId : r.note.folderId);
      if (d && d.baseVersion !== r.note.version) {
        setConflict(true);
        setNotice('An offline draft is based on an older version. Compare before saving.');
      } else setConflict(false);
    } catch (e) {
      if (e instanceof ApiError) {
        setError(message(e));
        setNote(null);
      } else {
        const cached = cachedNote(user.id, id);
        if (cached) {
          const d = readDraft(user.id, id);
          baseVersion.current = d?.baseVersion ?? cached.version;
          setNote(cached);
          setTitle(d?.title ?? cached.title);
          setContent(
            d?.content ?? (cached.format === 'html' ? cached.content : plainToHtml(cached.content)),
          );
          setFolderId(d && d.folderId !== undefined ? d.folderId : cached.folderId);
          setNotice(
            'Offline: editing a cached copy. Changes remain on this device until saved online.',
          );
        } else setError('This note has not been cached. Reconnect to open it.');
      }
    } finally {
      setLoading(false);
    }
  }, [id, user.id]);
  useEffect(() => {
    void load();
    const connected = () => setOnline(navigator.onLine);
    window.addEventListener('online', connected);
    window.addEventListener('offline', connected);
    return () => {
      window.removeEventListener('online', connected);
      window.removeEventListener('offline', connected);
    };
  }, [load]);
  useEffect(() => {
    if (!note || !dirty) return;
    try {
      saveDraft(user.id, id, {
        title,
        content,
        format: 'html',
        folderId,
        baseVersion: baseVersion.current,
        updatedAt: new Date().toISOString(),
      });
    } catch {
      setError('Browser draft storage is full. Export your draft before leaving.');
    }
  }, [title, content, folderId, dirty, note, id, user.id]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  useEffect(() => {
    const s = io();
    s.on('note:changed', (event: { noteId: string; version?: number }) => {
      if (
        event.noteId === id &&
        (!event.version || event.version > Number(note?.version ?? 0)) &&
        !saving.current
      )
        setNotice(
          'This note changed elsewhere. Load the latest version before making further changes.',
        );
    });
    s.on('access:changed', () => {
      setNotice('Access settings changed. Reopen this note to refresh permissions.');
      setRefresh((n) => n + 1);
    });
    s.on('suggestion:changed', (event: { noteId: string }) => {
      if (event.noteId === id) setRefresh((n) => n + 1);
    });
    return () => {
      s.disconnect();
    };
  }, [id, note?.version]);
  const save = useCallback(async () => {
    if (!note || !dirty || saving.current || !online || conflict || !title.trim() || !canEdit)
      return;
    saving.current = true;
    setBusy(true);
    setError('');
    const snapshot = { title: title.trim(), content, folderId };
    try {
      if (owner) {
        const r = await api(`/notes/${id}`, 'PATCH', {
          ...snapshot,
          format: 'html',
          expectedVersion: note.version,
        });
        const next = { ...note, ...r.note };
        setNote(next);
        baseVersion.current = next.version;
        cacheNote(user.id, next);
        if (
          draftRef.current.content === snapshot.content &&
          draftRef.current.title.trim() === snapshot.title &&
          draftRef.current.folderId === snapshot.folderId
        ) {
          clearDraft(user.id, id);
          setTitle(r.note.title);
          setContent(r.note.content);
        }
        setNotice('Saved');
      } else {
        await api(`/notes/${id}/suggestions`, 'POST', {
          title: snapshot.title,
          content,
          format: 'html',
          baseVersion: note.version,
        });
        clearDraft(user.id, id);
        setNotice('Suggestion submitted. The original has not changed.');
        await load();
        setTab('suggestions');
        setRefresh((n) => n + 1);
      }
    } catch (e) {
      setError(message(e));
      if (e instanceof ApiError && e.status === 409) setConflict(true);
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }, [note, dirty, online, conflict, title, content, folderId, canEdit, owner, id, user.id, load]);
  useEffect(() => {
    if (!owner || !dirty || busy || error || conflict || !online) return;
    const timer = setTimeout(() => void save(), 1100);
    return () => clearTimeout(timer);
  }, [owner, dirty, busy, error, conflict, online, save]);
  useEffect(() => {
    if (tab === 'write' || tab === 'chat' || !note || note.deletedAt) return;
    let active = true;
    setTools(null);
    const path =
      tab === 'sharing'
        ? 'collaborators'
        : tab === 'history'
          ? 'versions'
          : tab === 'files'
            ? 'attachments'
            : tab === 'activity'
              ? 'audit'
              : 'suggestions';
    api(`/notes/${id}/${path}`)
      .then((r) => {
        if (active) setTools(r);
      })
      .catch((e) => {
        if (active) setError(message(e));
      });
    if (tab === 'sharing')
      api('/groups')
        .then((r) => setGroups(r.groups))
        .catch(() => {});
    return () => {
      active = false;
    };
  }, [tab, id, refresh, note?.deletedAt]);
  async function action(path: string, method: string, body?: unknown, reload = false) {
    if (saving.current) return;
    setBusy(true);
    setError('');
    try {
      await api(path, method, body);
      setRefresh((n) => n + 1);
      if (reload) {
        clearDraft(user.id, id);
        await load();
      }
      setNotice('Done');
      return true;
    } catch (e) {
      setError(message(e));
      return false;
    } finally {
      setBusy(false);
    }
  }
  function close() {
    if (busy) return;
    if (
      dirty &&
      !confirm(
        'Leave this editor? Your draft remains on this device, but may not be saved to the server.',
      )
    )
      return;
    onClose();
  }
  async function exportNote(kind: string) {
    const name = (title || 'note').replace(/[^a-z0-9 _-]/gi, '').slice(0, 80) || 'note';
    const text = textFromHtml(content);
    if (kind === 'pdf') {
      const { jsPDF } = await import('jspdf');
      const pdf = new jsPDF();
      const lines = pdf.splitTextToSize(`${title}\n\n${text}`, 175);
      let y = 20;
      for (const line of lines) {
        if (y > 277) {
          pdf.addPage();
          y = 20;
        }
        pdf.text(line, 18, y);
        y += 7;
      }
      pdf.save(`${name}.pdf`);
    } else if (kind === 'docx') {
      const { Document, Packer, Paragraph, TextRun } = await import('docx');
      const doc = new Document({
        sections: [
          {
            children: [
              new Paragraph({ children: [new TextRun({ text: title, bold: true, size: 36 })] }),
              ...text.split('\n').map((line) => new Paragraph({ children: [new TextRun(line)] })),
            ],
          },
        ],
      });
      download(`${name}.docx`, await Packer.toBlob(doc));
    } else if (kind === 'md') {
      const { default: TurndownService } = await import('turndown');
      download(`${name}.md`, `# ${title}\n\n${new TurndownService().turndown(content)}`);
    } else if (kind === 'html')
      download(
        `${name}.html`,
        `<!doctype html><html><head><meta charset="utf-8"><title>${name}</title></head><body>${content}</body></html>`,
        'text/html',
      );
    else if (kind === 'json')
      download(
        `${name}.json`,
        JSON.stringify({ title, content, format: 'html', version: note?.version }, null, 2),
        'application/json',
      );
    else
      download(`${name}.${kind}`, kind === 'md' ? `# ${title}\n\n${text}` : `${title}\n\n${text}`);
  }
  if (loading)
    return (
      <section className="page">
        <p role="status">Opening note…</p>
      </section>
    );
  if (!note)
    return (
      <section className="page">
        <button onClick={onClose}>Back</button>
        <p role="alert">{error}</p>
      </section>
    );
  return (
    <section className="note-page">
      <header className="note-header row spread wrap">
        <button className="secondary" disabled={busy} onClick={close}>
          Back to workspace
        </button>
        <span className="badge">
          {!online
            ? 'Offline draft'
            : busy
              ? 'Saving…'
              : dirty
                ? 'Unsaved changes'
                : `Version ${note.version}`}
        </span>
        <div className="row wrap">
          <select
            aria-label="Export note"
            defaultValue=""
            onChange={(e) => {
              if (e.target.value)
                void exportNote(e.target.value).catch((e) => setError(message(e)));
              e.target.value = '';
            }}
          >
            <option value="" disabled>
              Export…
            </option>
            {['txt', 'md', 'html', 'pdf', 'docx', 'json'].map((k) => (
              <option key={k} value={k}>
                {k.toUpperCase()}
              </option>
            ))}
          </select>
          {canEdit && (
            <button disabled={busy || !dirty || !online || conflict} onClick={() => void save()}>
              {owner ? 'Save now' : 'Submit suggestion'}
            </button>
          )}
          {owner && (
            <button
              disabled={busy || !online}
              className="danger"
              onClick={() => {
                if (
                  confirm(
                    note.deletedAt
                      ? 'Permanently delete this note and its attachments, messages and history? This cannot be undone.'
                      : 'Move this note to Trash?',
                  )
                )
                  void action(
                    `/notes/${id}${note.deletedAt ? '?permanent=true' : ''}`,
                    'DELETE',
                  ).then((ok) => {
                    if (ok) onClose();
                  });
              }}
            >
              {note.deletedAt ? 'Delete permanently' : 'Move to trash'}
            </button>
          )}
        </div>
      </header>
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
      {note.deletedAt ? (
        <div className="panel">
          <h2>This note is in Trash</h2>
          <p>Restore it to edit or share it again.</p>
          <button
            disabled={busy}
            onClick={() => void action(`/notes/${id}/restore`, 'POST', {}, true)}
          >
            Restore note
          </button>
        </div>
      ) : null}
      {conflict && (
        <section className="panel conflict">
          <h2>Your draft has a version conflict</h2>
          <p>It has not overwritten the server. Export it or compare before continuing.</p>
          <button
            className="secondary"
            onClick={() =>
              void api(`/notes/${id}`)
                .then((r) => setLatest(r.note))
                .catch((e) => setError(message(e)))
            }
          >
            Compare latest
          </button>
          {latest && (
            <>
              <h3>Latest server title: {latest.title}</h3>
              <pre>
                {textFromHtml(
                  latest.format === 'html' ? latest.content : plainToHtml(latest.content),
                )}
              </pre>
              <div className="row wrap">
                <button
                  className="secondary"
                  onClick={() => {
                    if (confirm('Discard your local draft and use the server version?')) {
                      clearDraft(user.id, id);
                      setConflict(false);
                      void load();
                    }
                  }}
                >
                  Use server version
                </button>
                <button
                  onClick={() => {
                    if (
                      confirm(
                        'Use your entire draft as the next version? Review both copies first.',
                      )
                    ) {
                      baseVersion.current = latest.version;
                      setNote({ ...note, ...latest });
                      setConflict(false);
                      setError('');
                      setNotice('Draft rebased. Save when ready.');
                    }
                  }}
                >
                  Keep my draft against latest
                </button>
              </div>
            </>
          )}
        </section>
      )}
      <div className="note-body">
        <input
          aria-label="Note title"
          className="title-input"
          value={title}
          maxLength={200}
          disabled={!canEdit || busy}
          onChange={(e) => {
            setTitle(e.target.value);
            setError('');
          }}
        />
        {owner && !note.deletedAt && (
          <label className="folder-picker">
            Folder
            <select
              value={folderId ?? ''}
              disabled={busy}
              onChange={(e) => {
                setFolderId(e.target.value || null);
                setError('');
              }}
            >
              <option value="">Unfiled Notes</option>
              {folders.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <nav className="tabs" aria-label="Note tools">
          {[
            'write',
            ...(note.chatAccess !== 'none' && !note.deletedAt ? ['chat'] : []),
            ...(!note.deletedAt ? ['files', 'suggestions', 'history'] : []),
            ...(owner && !note.deletedAt ? ['sharing', 'activity'] : []),
          ].map((t) => (
            <button key={t} className={tab === t ? 'active' : 'ghost'} onClick={() => setTab(t)}>
              {t === 'write' ? 'Editor' : t[0].toUpperCase() + t.slice(1)}
            </button>
          ))}
        </nav>
        {tab === 'write' && (
          <>
            <RichEditor
              value={content}
              onChange={(v) => {
                setContent(v);
                setError('');
              }}
              editable={canEdit && !busy}
            />
            <p className="muted">
              {owner
                ? 'Autosaves after a typing pause.'
                : note.noteAccess === 'suggest'
                  ? 'Your edits are a local draft until submitted for review.'
                  : 'Read-only access.'}{' '}
              Offline drafts stay in this browser until synchronized.
            </p>
          </>
        )}
        {tab === 'chat' && note.chatAccess !== 'none' && (
          <Chat key={id} type="note" id={id} canPost={note.chatAccess === 'post'} />
        )}
        {tab === 'files' && (
          <section className="panel">
            <h2>Attachments</h2>
            {owner && (
              <label>
                Upload (maximum 10 MB)
                <input
                  type="file"
                  disabled={busy}
                  accept=".pdf,.txt,.md,.png,.jpg,.jpeg,.webp,.gif,.zip,.docx,.xlsx,.csv"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      const data = new FormData();
                      data.append('file', file);
                      void action(`/notes/${id}/attachments`, 'POST', data);
                    }
                    e.target.value = '';
                  }}
                />
              </label>
            )}
            <ul>
              {tools?.attachments?.map((f: any) => (
                <li className="row spread" key={f.id}>
                  <a href={`/api/attachments/${f.id}`}>
                    {f.filename} ({Math.ceil(f.size / 1024)} KB)
                  </a>
                  {owner && (
                    <button
                      disabled={busy}
                      className="danger"
                      onClick={() => {
                        if (confirm('Delete this attachment?'))
                          void action(`/attachments/${f.id}`, 'DELETE');
                      }}
                    >
                      Delete
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
        {tab === 'sharing' && owner && (
          <section className="panel">
            <h2>Share selected work</h2>
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                const d = new FormData(e.currentTarget);
                void action(`/notes/${id}/invite`, 'POST', Object.fromEntries(d)).then((ok) => {
                  if (ok) setNotice('Note added to their Shared Notes. No email confirmation is needed.');
                });
              }}
            >
              <label>
                Email or username
                <input name="identity" required />
              </label>
              <div className="row">
                <select name="noteAccess">
                  <option value="read">Read note</option>
                  <option value="suggest">Suggest edits</option>
                </select>
                <select name="chatAccess">
                  <option value="read">Read discussion</option>
                  <option value="post">Post in discussion</option>
                  <option value="none">No discussion access</option>
                </select>
                <button disabled={busy}>Invite</button>
              </div>
            </form>
            <h3>Collaborators</h3>
            {tools?.collaborators?.map((c: any) => (
              <div key={c.id}>
                <Permissions
                  item={c}
                  onSave={(d) => action(`/notes/${id}/collaborators/${c.userId}`, 'PATCH', d)}
                />
                {!c.revoked && (
                  <button
                    disabled={busy}
                    className="secondary"
                    onClick={() => {
                      if (
                        confirm(
                          'Transfer ownership to this collaborator? You will no longer control the original.',
                        )
                      )
                        void action(`/notes/${id}/transfer`, 'POST', { userId: c.userId }, true);
                    }}
                  >
                    Transfer ownership to {c.user.username ?? c.user.email}
                  </button>
                )}
              </div>
            ))}
            <h3>Share with a group you administer</h3>
            <form
              className="row wrap"
              onSubmit={(e) => {
                e.preventDefault();
                void action(
                  `/notes/${id}/groups`,
                  'POST',
                  Object.fromEntries(new FormData(e.currentTarget)),
                );
              }}
            >
              <select name="groupId" required defaultValue="">
                <option value="" disabled>
                  Choose group
                </option>
                {groups
                  .filter(
                    (g) =>
                      g.ownerId === user.id ||
                      g.members.some((m: any) => m.userId === user.id && m.isAdmin),
                  )
                  .map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
              </select>
              <select name="noteAccess">
                <option value="read">Read note</option>
                <option value="suggest">Suggest edits</option>
              </select>
              <select name="chatAccess">
                <option value="post">Post in chat</option>
                <option value="read">Read chat</option>
                <option value="none">No chat</option>
              </select>
              <button disabled={busy}>Share</button>
            </form>
            {tools?.groups?.map((g: any) => (
              <div className="row spread" key={g.id}>
                <span>{g.group.name}</span>
                <button
                  className="danger"
                  disabled={busy}
                  onClick={() => void action(`/notes/${id}/groups/${g.groupId}`, 'DELETE')}
                >
                  Unshare group
                </button>
              </div>
            ))}
            <p className="muted">
              An explicit collaborator setting overrides group access. Revoking it blocks access
              through groups too. Removing chat access blocks the entire discussion; note access is
              unchanged.
            </p>
          </section>
        )}
        {tab === 'history' && (
          <section className="panel">
            <h2>Version history</h2>
            {tools?.versions?.map((v: any) => (
              <details key={v.id}>
                <summary>
                  Version {v.version} · {v.author?.username ?? 'Former member'} ·{' '}
                  {new Date(v.createdAt).toLocaleString()}
                </summary>
                <h3>{v.title}</h3>
                <pre>{textFromHtml(v.format === 'html' ? v.content : plainToHtml(v.content))}</pre>
                {owner && (
                  <button
                    disabled={busy || dirty}
                    onClick={() => {
                      if (confirm('Restore this snapshot as a new version?'))
                        void action(
                          `/notes/${id}/versions/${v.version}/restore`,
                          'POST',
                          { expectedVersion: note.version },
                          true,
                        );
                    }}
                  >
                    Restore as new version
                  </button>
                )}
              </details>
            ))}
          </section>
        )}
        {tab === 'suggestions' && (
          <section className="panel">
            <h2>Suggested changes</h2>
            {!tools?.suggestions?.length && <p>No suggestions yet.</p>}
            {tools?.suggestions?.map((s: any) => (
              <article className="suggestion" key={s.id}>
                <div className="row spread">
                  <h3>
                    {s.author?.username ?? 'Former member'} · based on version {s.baseVersion}
                  </h3>
                  <span className="badge">{s.status}</span>
                </div>
                <h4>{s.title}</h4>
                <div className="comparison">
                  <div>
                    <strong>Current note</strong>
                    <pre>{textFromHtml(content)}</pre>
                  </div>
                  <div>
                    <strong>Suggested replacement</strong>
                    <pre>
                      {textFromHtml(s.format === 'html' ? s.content : plainToHtml(s.content))}
                    </pre>
                  </div>
                </div>
                {owner && s.status === 'pending' && (
                  <div className="row">
                    <button
                      disabled={busy || dirty}
                      onClick={() =>
                        void action(
                          `/notes/${id}/suggestions/${s.id}/review`,
                          'POST',
                          { action: 'approve' },
                          true,
                        )
                      }
                    >
                      Approve and merge
                    </button>
                    <button
                      disabled={busy}
                      className="secondary"
                      onClick={() =>
                        void action(`/notes/${id}/suggestions/${s.id}/review`, 'POST', {
                          action: 'reject',
                        })
                      }
                    >
                      Reject
                    </button>
                  </div>
                )}
              </article>
            ))}
          </section>
        )}
        {tab === 'activity' && (
          <section className="panel">
            <h2>Activity record</h2>
            {tools?.events?.map((event: any) => (
              <p key={event.id}>
                {event.user?.username ?? 'Former member'} · {event.action.replaceAll('_', ' ')} ·{' '}
                {new Date(event.createdAt).toLocaleString()}
              </p>
            ))}
          </section>
        )}
      </div>
    </section>
  );
}
