import type { Server } from 'socket.io';
import { noteAccess, roomAccess } from './access.js';
import { sessionPool } from './session.js';
import { prisma } from './prisma.js';
let io: Server | undefined;
export function setRealtime(server: Server) {
  io = server;
}
export async function activeSocket(sessionId: string, userId: string) {
  const result = await sessionPool.query(
    'SELECT sess FROM sessions WHERE sid=$1 AND expire>NOW()',
    [sessionId],
  );
  const session = result.rows[0]?.sess;
  if (!session || session.userId !== userId) return false;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { authVersion: true, emailVerifiedAt: true },
  });
  return !!user?.emailVerifiedAt && user.authVersion === session.authVersion;
}
export async function noteEvent(noteId: string, event: string, payload: unknown) {
  if (!io) return;
  for (const socket of await io.fetchSockets()) {
    try {
      if (!(await activeSocket(socket.data.sessionId, socket.data.userId))) continue;
      await noteAccess(socket.data.userId, noteId);
      socket.emit(event, payload);
    } catch {}
  }
}
export async function chatEvent(type: string, id: string, event: string, payload: unknown) {
  if (!io) return;
  for (const socket of await io.fetchSockets()) {
    if (socket.data.roomType !== type || socket.data.roomId !== id) continue;
    try {
      if (!(await activeSocket(socket.data.sessionId, socket.data.userId))) continue;
      await roomAccess(socket.data.userId, type, id);
      socket.emit(event, payload);
    } catch {
      socket.emit('access:changed');
    }
  }
}
export function accessChanged() {
  io?.emit('access:changed');
}
