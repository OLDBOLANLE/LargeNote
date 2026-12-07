import { prisma } from './prisma.js';
import { HttpError } from './security.js';
export async function noteAccess(userId: string, noteId: string, allowTrash = false) {
  const note = await prisma.note.findUnique({ where: { id: noteId } });
  if (!note || (note.deletedAt && !(allowTrash && note.userId === userId)))
    throw new HttpError(404, 'Note not found');
  if (note.userId === userId)
    return { note, owner: true, noteAccess: 'suggest', chatAccess: 'post' };
  const direct = await prisma.noteCollaborator.findUnique({
    where: { noteId_userId: { noteId, userId } },
  });
  if (direct) {
    if (direct.revoked) throw new HttpError(404, 'Note not found');
    return { note, owner: false, noteAccess: direct.noteAccess, chatAccess: direct.chatAccess };
  }
  const groups = await prisma.groupNote.findMany({
    where: { noteId, group: { members: { some: { userId } } } },
  });
  if (!groups.length) throw new HttpError(404, 'Note not found');
  return {
    note,
    owner: false,
    noteAccess: groups.some((g) => g.noteAccess === 'suggest') ? 'suggest' : 'read',
    chatAccess: groups.some((g) => g.chatAccess === 'post')
      ? 'post'
      : groups.some((g) => g.chatAccess === 'read')
        ? 'read'
        : 'none',
  };
}
export async function ownNote(userId: string, noteId: string, trash = false) {
  const a = await noteAccess(userId, noteId, trash);
  if (!a.owner) throw new HttpError(403, 'Only the owner can do this');
  return a.note;
}
export async function groupAccess(userId: string, groupId: string, admin = false) {
  const g = await prisma.group.findUnique({ where: { id: groupId }, include: { members: true } });
  const member = g?.members.find((m) => m.userId === userId);
  if (!g || !member) throw new HttpError(404, 'Group not found');
  if (admin && g.ownerId !== userId && !member.isAdmin)
    throw new HttpError(403, 'Group administrator access required');
  return g;
}
export async function roomAccess(userId: string, type: string, id: string, post = false) {
  if (type === 'group') {
    const group = await groupAccess(userId, id);
    if (group.ownerId === userId) return;
    const member = group.members.find((m) => m.userId === userId)!;
    if (member.chatAccess === 'none' || (post && member.chatAccess !== 'post'))
      throw new HttpError(403, 'Group discussion permission required');
    return;
  }
  if (type !== 'note') throw new HttpError(400, 'Invalid discussion');
  const a = await noteAccess(userId, id);
  if (a.chatAccess === 'none' || (post && a.chatAccess !== 'post'))
    throw new HttpError(403, 'You do not have permission for this discussion');
}
