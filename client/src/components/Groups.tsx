import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { api, message } from '../lib/api';
import type { User } from '../lib/api';
import Chat from './Chat';
export default function Groups({
  user,
  onOpenNote,
}: {
  user: User;
  onOpenNote: (id: string) => void;
}) {
  const [groups, setGroups] = useState<any[]>([]),
    [selected, setSelected] = useState<string | null>(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [refresh, setRefresh] = useState(0);
  useEffect(() => {
    api('/groups')
      .then((r) => setGroups(r.groups))
      .catch((e) => setError(message(e)));
    const timer = window.setInterval(() => setRefresh((n) => n + 1), 15000);
    return () => window.clearInterval(timer);
  }, [refresh]);
  useEffect(() => {
    const socket = io();
    socket.on('access:changed', () => setRefresh((n) => n + 1));
    return () => {
      socket.disconnect();
    };
  }, []);
  async function act(path: string, method: string, body?: unknown) {
    setBusy(true);
    setError('');
    try {
      await api(path, method, body);
      setRefresh((n) => n + 1);
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  const group = groups.find((g) => g.id === selected),
    isOwner = group?.ownerId === user.id,
    admin = isOwner || group?.members.some((m: any) => m.userId === user.id && m.isAdmin);
  return (
    <section className="page">
      <h1>Groups</h1>
      <p className="muted">People, shared work, and the conversation around it.</p>
      {error && (
        <p role="alert" className="alert">
          {error}
        </p>
      )}
      <form
        className="row wrap"
        onSubmit={(e) => {
          e.preventDefault();
          const f = e.currentTarget;
          const name = new FormData(f).get('name');
          void act('/groups', 'POST', { name }).then(() => f.reset());
        }}
      >
        <input
          name="name"
          aria-label="New group name"
          placeholder="New group name"
          required
          maxLength={100}
        />
        <button disabled={busy}>Create group</button>
      </form>
      <div className="group-layout">
        <nav className="panel stack" aria-label="Your groups">
          {groups.map((g) => (
            <button
              key={g.id}
              className={selected === g.id ? 'active' : 'secondary'}
              onClick={() => setSelected(g.id)}
            >
              {g.name}
            </button>
          ))}
          {!groups.length && <p>No groups yet. Create one or accept an invitation.</p>}
        </nav>
        {group && (
          <div className="stack">
            <section className="panel">
              <div className="row spread">
                <h2>{group.name}</h2>
                <span className="badge">
                  {isOwner ? 'Owner' : admin ? 'Administrator' : 'Member'}
                </span>
              </div>
              {admin && (
                <>
                  <form
                    className="row wrap"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void act(`/groups/${group.id}`, 'PATCH', {
                        name: new FormData(e.currentTarget).get('name'),
                      });
                    }}
                  >
                    <input
                      name="name"
                      aria-label="Rename group"
                      defaultValue={group.name}
                      key={group.name}
                      required
                      maxLength={100}
                    />
                    <button disabled={busy} className="secondary">
                      Rename
                    </button>
                  </form>
                  <form
                    className="row wrap"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void act(`/groups/${group.id}/invite`, 'POST', {
                        identity: new FormData(e.currentTarget).get('identity'),
                      });
                    }}
                  >
                    <input
                      name="identity"
                      aria-label="Invite email or username"
                      placeholder="Email or username"
                      required
                    />
                    <button disabled={busy}>Invite member</button>
                  </form>
                </>
              )}
              <h3>Members</h3>
              {group.members.map((m: any) => (
                <div className="member row wrap" key={m.id}>
                  <span>
                    {m.user.username ?? m.user.email}{' '}
                    {m.userId === group.ownerId ? '· owner' : m.isAdmin ? '· admin' : ''}
                  </span>
                  {admin && m.userId !== group.ownerId && (
                    <select
                      aria-label={`Chat permission for ${m.user.username ?? m.user.email}`}
                      value={m.chatAccess}
                      disabled={busy}
                      onChange={(e) =>
                        void act(`/groups/${group.id}/members/${m.userId}`, 'PATCH', {
                          chatAccess: e.target.value,
                        })
                      }
                    >
                      <option value="post">Read and post</option>
                      <option value="read">Read only</option>
                      <option value="none">No chat</option>
                    </select>
                  )}
                  {isOwner && m.userId !== user.id && (
                    <>
                      <button
                        className="secondary"
                        disabled={busy}
                        onClick={() =>
                          void act(`/groups/${group.id}/members/${m.userId}`, 'PATCH', {
                            isAdmin: !m.isAdmin,
                          })
                        }
                      >
                        {m.isAdmin ? 'Remove admin' : 'Make admin'}
                      </button>
                      <button
                        className="secondary"
                        disabled={busy}
                        onClick={() => {
                          if (confirm('Transfer group ownership to this member?'))
                            void act(`/groups/${group.id}/transfer`, 'POST', { userId: m.userId });
                        }}
                      >
                        Transfer ownership
                      </button>
                    </>
                  )}
                  {(admin || m.userId === user.id) && m.userId !== group.ownerId && (
                    <button
                      className="danger"
                      disabled={busy}
                      onClick={() => {
                        if (
                          confirm(
                            'Remove this membership? Group chat and group-granted note access will end.',
                          )
                        )
                          void act(`/groups/${group.id}/members/${m.userId}`, 'DELETE');
                      }}
                    >
                      {m.userId === user.id ? 'Leave group' : 'Remove'}
                    </button>
                  )}
                </div>
              ))}
              <h3>Shared notes</h3>
              {group.notes
                .filter((n: any) => !n.note.deletedAt)
                .map((n: any) => (
                  <button className="secondary" key={n.id} onClick={() => onOpenNote(n.noteId)}>
                    {n.note.title}
                  </button>
                ))}
              <p className="muted">
                Share a note from its Sharing tab. Individual permissions can override group
                permissions.
              </p>
              {isOwner && (
                <button
                  className="danger"
                  disabled={busy}
                  onClick={() => {
                    if (
                      confirm(
                        'Delete this group and its message history? Notes will remain with their owners.',
                      )
                    )
                      void act(`/groups/${group.id}`, 'DELETE').then(() => setSelected(null));
                  }}
                >
                  Delete group
                </button>
              )}
            </section>
            {(isOwner ||
              group.members.find((m: any) => m.userId === user.id)?.chatAccess !== 'none') && (
              <Chat
                key={group.id}
                type="group"
                id={group.id}
                canPost={
                  isOwner ||
                  group.members.find((m: any) => m.userId === user.id)?.chatAccess === 'post'
                }
              />
            )}
          </div>
        )}
      </div>
    </section>
  );
}
export function Invitations({ onChanged }: { onChanged: () => void }) {
  const [items, setItems] = useState<any[]>([]),
    [error, setError] = useState(''),
    [refresh, setRefresh] = useState(0),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    api('/invitations')
      .then((r) => setItems(r.invitations))
      .catch((e) => setError(message(e)));
    const timer = window.setInterval(() => setRefresh((n) => n + 1), 15000);
    return () => window.clearInterval(timer);
  }, [refresh]);
  async function respond(id: string, action: string) {
    setBusy(true);
    try {
      await api(`/invitations/${id}/respond`, 'POST', { action });
      setRefresh((n) => n + 1);
      onChanged();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="page">
      <h1>Invitations</h1>
      <p className="muted">Choose which shared spaces to join.</p>
      {error && <p className="alert">{error}</p>}
      {items.length === 0 && <p>No pending invitations.</p>}
      {items.map((i) => (
        <article className="panel" key={i.id}>
          <h2>{i.group?.name ?? i.note?.title}</h2>
          <p>
            From {i.inviter.username ?? 'a member'} ·{' '}
            {i.group
              ? 'Group membership'
              : `${i.noteAccess === 'suggest' ? 'Suggest edits' : 'Read note'} / ${i.chatAccess} chat`}
          </p>
          <div className="row">
            <button disabled={busy} onClick={() => void respond(i.id, 'accept')}>
              Accept
            </button>
            <button
              disabled={busy}
              className="secondary"
              onClick={() => void respond(i.id, 'decline')}
            >
              Decline
            </button>
          </div>
        </article>
      ))}
    </section>
  );
}
