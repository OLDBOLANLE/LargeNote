import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import type { Socket } from 'socket.io-client';
import { api, message } from '../lib/api';
type Message = {
  id: string;
  text: string;
  createdAt: string;
  user: { id: string; username: string | null } | null;
};
export default function Chat({
  type,
  id,
  canPost = true,
}: {
  type: 'group' | 'note';
  id: string;
  canPost?: boolean;
}) {
  const [messages, setMessages] = useState<Message[]>([]),
    [text, setText] = useState(''),
    [notice, setNotice] = useState('Connecting…'),
    [online, setOnline] = useState<string[]>([]),
    [typing, setTyping] = useState(''),
    [hasMore, setHasMore] = useState(false),
    [sending, setSending] = useState(false),
    [ready, setReady] = useState(false);
  const socket = useRef<Socket | null>(null);
  const bottom = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    let live = true;
    let timer: ReturnType<typeof setTimeout>;
    setMessages([]);
    setNotice('Connecting…');
    setReady(false);
    setOnline([]);
    async function history() {
      try {
        const r = await api(`/discussions/${type}/${id}/messages`);
        if (live) {
          setMessages((old) => {
            const combined = new Map<string, Message>();
            for (const item of [...r.messages, ...old]) combined.set(item.id, item);
            return [...combined.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
          });
          setHasMore(r.hasMore);
        }
      } catch (e) {
        if (live) setNotice(message(e));
      }
    }
    void history();
    const s = io({ autoConnect: true });
    socket.current = s;
    s.on('connect', () => {
      s.emit('discussion:join', { type, id }, (r: { error?: string }) => {
        if (!live) return;
        setNotice(r.error ?? 'Connected');
        setReady(!r.error);
        if (!r.error) void history();
      });
    });
    s.on('connect_error', () => {
      setReady(false);
      setNotice('Disconnected. Sign in again if your session expired.');
    });
    s.on('disconnect', () => {
      setReady(false);
      setNotice('Disconnected — reconnecting…');
    });
    s.on('chat:message', (r: { type: string; id: string; message: Message }) => {
      if (r.id === id && r.type === type)
        setMessages((old) => (old.some((m) => m.id === r.message.id) ? old : [...old, r.message]));
    });
    s.on('presence', (r: { users: { username: string }[] }) =>
      setOnline(r.users.map((u) => u.username)),
    );
    s.on('chat:typing', (r: { username: string }) => {
      setTyping(`${r.username} is typing…`);
      clearTimeout(timer);
      timer = setTimeout(() => setTyping(''), 1800);
    });
    s.on('access:changed', () => {
      void history();
      s.emit('discussion:join', { type, id }, (r: { error?: string }) => {
        if (r.error) {
          setReady(false);
          setMessages([]);
          setNotice('Discussion access changed. Refresh to check your permissions.');
          s.disconnect();
        }
      });
    });
    return () => {
      live = false;
      clearTimeout(timer);
      s.emit('discussion:leave');
      s.disconnect();
      socket.current = null;
    };
  }, [type, id]);
  useEffect(() => {
    bottom.current?.scrollIntoView({ block: 'nearest' });
  }, [messages.length]);
  async function older() {
    try {
      const r = await api(
        `/discussions/${type}/${id}/messages?before=${encodeURIComponent(messages[0].createdAt)}`,
      );
      setMessages((old) => [
        ...r.messages.filter((m: Message) => !old.some((x) => x.id === m.id)),
        ...old,
      ]);
      setHasMore(r.hasMore);
    } catch (e) {
      setNotice(message(e));
    }
  }
  function send() {
    if (!text.trim() || sending || !ready || !socket.current?.connected) return;
    setSending(true);
    socket.current
      ?.timeout(7000)
      .emit('chat:send', { type, id, text }, (timeout: Error | null, r: { error?: string }) => {
        setSending(false);
        if (timeout || r?.error)
          setNotice(r?.error ?? 'Delivery not confirmed. Check history before retrying.');
        else {
          setText('');
          setNotice('Connected');
        }
      });
  }
  return (
    <section className="chat panel">
      <div className="row spread">
        <h3>{type === 'group' ? 'Group chat' : 'Note discussion'}</h3>
        <span className="badge">{notice}</span>
      </div>
      <p className="muted">Online: {online.join(', ') || 'Nobody yet'}</p>
      <div className="messages">
        {hasMore && (
          <button className="secondary" onClick={() => void older()}>
            Load older messages
          </button>
        )}
        {messages.map((m) => (
          <article key={m.id} className="bubble">
            <strong>{m.user?.username ?? 'Former member'}</strong>
            <time>{new Date(m.createdAt).toLocaleString()}</time>
            <p>{m.text}</p>
          </article>
        ))}
        <div ref={bottom} />
      </div>
      <p role="status" className="muted">
        {typing}
      </p>
      {canPost ? (
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <input
            aria-label="Message"
            placeholder="Discuss an idea…"
            value={text}
            maxLength={4000}
            onChange={(e) => {
              setText(e.target.value);
              socket.current?.emit('chat:typing', { type, id });
            }}
          />
          <button disabled={sending || !text.trim() || !ready}>
            {sending ? 'Sending…' : 'Send'}
          </button>
        </form>
      ) : (
        <p className="muted">You can read this discussion but cannot post.</p>
      )}
    </section>
  );
}
