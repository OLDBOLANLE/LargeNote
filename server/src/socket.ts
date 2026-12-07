import { Server } from 'socket.io';
import type { Server as HttpServer } from 'node:http';
import type { Request } from 'express';
import { z } from 'zod';
import { sessionMiddleware } from './lib/session.js';
import { prisma } from './lib/prisma.js';
import { roomAccess } from './lib/access.js';
import { chatEvent, setRealtime, activeSocket } from './lib/realtime.js';
const room = z.object({ type: z.enum(['note', 'group']), id: z.uuid() });
export function attachSockets(server: HttpServer) {
  const io = new Server(server, {
    maxHttpBufferSize: 16 * 1024,
    allowRequest: (req, done) => {
      const origin = req.headers.origin;
      done(null, !origin || origin === (process.env.APP_URL ?? 'http://localhost:5173'));
    },
  });
  io.engine.use(sessionMiddleware);
  io.use(async (socket, next) => {
    try {
      const req = socket.request as Request;
      const user = req.session.userId
        ? await prisma.user.findUnique({ where: { id: req.session.userId } })
        : null;
      if (!user?.emailVerifiedAt || user.authVersion !== req.session.authVersion)
        throw new Error('Sign in and verify your email');
      socket.data.userId = user.id;
      socket.data.sessionId = req.sessionID;
      socket.data.username = user.username ?? 'Member';
      next();
    } catch {
      next(new Error('Authentication required'));
    }
  });
  setRealtime(io);
  io.on('connection', (socket) => {
    let lastEvent = 0;
    async function authenticated() {
      const req = socket.request as Request;
      const session = await new Promise<import('express-session').SessionData | null>(
        (resolve, reject) => sessionMiddlewareStore(req, resolve, reject),
      );
      const user = await prisma.user.findUnique({ where: { id: socket.data.userId } });
      if (
        !session ||
        !user ||
        session.userId !== user.id ||
        session.authVersion !== user.authVersion ||
        !user.emailVerifiedAt
      )
        throw new Error('Session expired');
    }
    async function presence(type: string, id: string) {
      const users = new Map<string, string>();
      for (const s of await io.fetchSockets()) {
        if (s.data.roomType === type && s.data.roomId === id) {
          try {
            if (!(await activeSocket(s.data.sessionId, s.data.userId))) continue;
            await roomAccess(s.data.userId, type, id);
            users.set(s.data.userId, s.data.username);
          } catch {}
        }
      }
      await chatEvent(type, id, 'presence', {
        users: [...users].map(([id, username]) => ({ id, username })),
      });
    }
    socket.on('discussion:join', async (payload, ack = () => {}) => {
      try {
        await authenticated();
        const d = room.parse(payload);
        await roomAccess(socket.data.userId, d.type, d.id);
        const old = { type: socket.data.roomType, id: socket.data.roomId };
        socket.data.roomType = d.type;
        socket.data.roomId = d.id;
        if (old.id) await presence(old.type, old.id);
        await presence(d.type, d.id);
        ack({ ok: true });
      } catch {
        ack({ error: 'Discussion access denied' });
      }
    });
    socket.on('discussion:leave', async () => {
      const { roomType, roomId } = socket.data;
      socket.data.roomId = null;
      if (roomId) await presence(roomType, roomId);
    });
    socket.on('chat:send', async (payload, ack = () => {}) => {
      try {
        await authenticated();
        const d = room.extend({ text: z.string().trim().min(1).max(4000) }).parse(payload);
        if (Date.now() - lastEvent < 350) throw new Error('Please slow down');
        lastEvent = Date.now();
        await roomAccess(socket.data.userId, d.type, d.id, true);
        const message = await prisma.chatMessage.create({
          data: {
            userId: socket.data.userId,
            text: d.text,
            ...(d.type === 'note' ? { noteId: d.id } : { groupId: d.id }),
          },
          include: { user: { select: { id: true, username: true } } },
        });
        await chatEvent(d.type, d.id, 'chat:message', { type: d.type, id: d.id, message });
        ack({ ok: true });
      } catch (error) {
        ack({ error: error instanceof Error ? error.message : 'Message failed' });
      }
    });
    let lastTyping = 0;
    socket.on('chat:typing', async (payload) => {
      try {
        if (Date.now() - lastTyping < 900) return;
        lastTyping = Date.now();
        await authenticated();
        const d = room.parse(payload);
        await roomAccess(socket.data.userId, d.type, d.id, true);
        await chatEvent(d.type, d.id, 'chat:typing', {
          type: d.type,
          id: d.id,
          userId: socket.data.userId,
          username: socket.data.username,
        });
      } catch {}
    });
    socket.on('disconnect', () => {
      if (socket.data.roomId) void presence(socket.data.roomType, socket.data.roomId);
    });
  });
  return io;
}
function sessionMiddlewareStore(
  req: Request,
  resolve: (s: import('express-session').SessionData | null) => void,
  reject: (e: unknown) => void,
) {
  req.sessionStore.get(req.sessionID, (error, s) => (error ? reject(error) : resolve(s ?? null)));
}
