import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { noteAccess, ownNote, groupAccess } from '../lib/access.js';
import { cleanHtml, HttpError, permissions, uuid, revisionMatches } from '../lib/security.js';
import { noteEvent, accessChanged } from '../lib/realtime.js';
import { removeFiles } from '../lib/storage.js';
export const notesRouter = Router();
notesRouter.use(requireAuth);
const draft = z.object({
  title: z.string().trim().min(1).max(200),
  content: z.string().max(250000),
  format: z.enum(['plain', 'html']).default('html'),
});
const changes = draft
  .partial()
  .extend({ folderId: uuid.nullable().optional(), expectedVersion: z.number().int().positive() })
  .strict();
const authorSelect = { id: true, username: true } as const;
notesRouter.get('/', async (req, res) => {
  const uid = req.session.userId!;
  const q = z.string().max(200).optional().parse(req.query.q) ?? '';
  const folder = z.string().optional().parse(req.query.folderId);
  const view = z.enum(['all', 'shared', 'trash']).optional().parse(req.query.view) ?? 'all';
  const candidates = await prisma.note.findMany({
    where: {
      ...(view === 'trash'
        ? { userId: uid, deletedAt: { not: null } }
        : {
            deletedAt: null,
            OR: [
              { userId: uid },
              { collaborators: { some: { userId: uid, revoked: false } } },
              { groups: { some: { group: { members: { some: { userId: uid } } } } } },
            ],
          }),
      ...(folder
        ? { userId: uid, folderId: folder === 'unfiled' ? null : uuid.parse(folder) }
        : {}),
      ...(q
        ? {
            AND: [
              {
                OR: [
                  { title: { contains: q, mode: 'insensitive' } },
                  { content: { contains: q, mode: 'insensitive' } },
                ],
              },
            ],
          }
        : {}),
    },
    orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
  });
  const notes = [];
  for (const n of candidates) {
    try {
      const a = await noteAccess(uid, n.id, view === 'trash');
      if (view === 'shared' && a.owner) continue;
      notes.push({ ...n, owner: a.owner, noteAccess: a.noteAccess, chatAccess: a.chatAccess });
    } catch {}
  }
  res.json({ notes });
});
notesRouter.post('/', async (req, res) => {
  const uid = req.session.userId!;
  const d = draft
    .extend({ folderId: uuid.nullable().default(null) })
    .parse({ title: 'Untitled', content: '', ...req.body });
  if (d.folderId && !(await prisma.folder.findFirst({ where: { id: d.folderId, userId: uid } })))
    throw new HttpError(404, 'Folder not found');
  const content = d.format === 'html' ? cleanHtml(d.content) : d.content;
  const note = await prisma.note.create({
    data: {
      userId: uid,
      ...d,
      content,
      versions: {
        create: { authorId: uid, version: 1, title: d.title, content, format: d.format },
      },
      audit: { create: { userId: uid, action: 'created' } },
    },
  });
  res.status(201).json({ note });
});
notesRouter.get('/:id', async (req, res) => {
  const a = await noteAccess(req.session.userId!, uuid.parse(req.params.id), true);
  res.json({
    note: { ...a.note, owner: a.owner, noteAccess: a.noteAccess, chatAccess: a.chatAccess },
  });
});
notesRouter.patch('/:id', async (req, res) => {
  const uid = req.session.userId!;
  const id = uuid.parse(req.params.id);
  await ownNote(uid, id);
  const d = changes.parse(req.body);
  if (d.folderId && !(await prisma.folder.findFirst({ where: { id: d.folderId, userId: uid } })))
    throw new HttpError(404, 'Folder not found');
  const note = await prisma.$transaction(async (tx) => {
    const old = await tx.note.findUniqueOrThrow({ where: { id } });
    revisionMatches(d.expectedVersion, old.version);
    const { expectedVersion, ...input } = d;
    const data = {
      ...input,
      ...(input.content !== undefined
        ? {
            content:
              (input.format ?? old.format) === 'html' ? cleanHtml(input.content) : input.content,
          }
        : {}),
      version: { increment: 1 },
    };
    const changed = await tx.note.updateMany({
      where: { id, userId: uid, version: expectedVersion, deletedAt: null },
      data,
    });
    if (!changed.count)
      throw new HttpError(409, 'Note changed elsewhere. Reload and compare your draft.');
    const n = await tx.note.findUniqueOrThrow({ where: { id } });
    await tx.noteVersion.create({
      data: {
        noteId: id,
        authorId: uid,
        version: n.version,
        title: n.title,
        content: n.content,
        format: n.format,
      },
    });
    return n;
  });
  await noteEvent(id, 'note:changed', { noteId: id, version: note.version });
  res.json({ note });
});
notesRouter.delete('/:id', async (req, res) => {
  const uid = req.session.userId!;
  const id = uuid.parse(req.params.id);
  await ownNote(uid, id, true);
  if (req.query.permanent === 'true') {
    const n = await ownNote(uid, id, true);
    if (!n.deletedAt) throw new HttpError(400, 'Move the note to trash first');
    const files = await prisma.attachment.findMany({
      where: { noteId: id },
      select: { storageKey: true },
    });
    await prisma.note.delete({ where: { id } });
    await removeFiles(files.map((f) => f.storageKey));
    accessChanged();
  } else {
    await prisma.note.update({ where: { id }, data: { deletedAt: new Date() } });
    accessChanged();
  }
  res.status(204).send();
});
notesRouter.post('/:id/restore', async (req, res) => {
  const id = uuid.parse(req.params.id);
  await ownNote(req.session.userId!, id, true);
  const note = await prisma.note.update({ where: { id }, data: { deletedAt: null } });
  res.json({ note });
});
notesRouter.get('/:id/versions', async (req, res) => {
  const id = uuid.parse(req.params.id);
  await noteAccess(req.session.userId!, id);
  const versions = await prisma.noteVersion.findMany({
    where: { noteId: id },
    include: { author: { select: authorSelect } },
    orderBy: { version: 'desc' },
  });
  res.json({ versions });
});
notesRouter.post('/:id/versions/:version/restore', async (req, res) => {
  const uid = req.session.userId!,
    id = uuid.parse(req.params.id);
  await ownNote(uid, id);
  const expected = z.number().int().parse(req.body.expectedVersion),
    version = z.coerce.number().int().positive().parse(req.params.version);
  const note = await prisma.$transaction(async (tx) => {
    const old = await tx.noteVersion.findUnique({
      where: { noteId_version: { noteId: id, version } },
    });
    if (!old) throw new HttpError(404, 'Version not found');
    const changed = await tx.note.updateMany({
      where: { id, userId: uid, version: expected, deletedAt: null },
      data: {
        title: old.title,
        content: old.content,
        format: old.format,
        version: { increment: 1 },
      },
    });
    if (!changed.count) throw new HttpError(409, 'Note changed. Reload before restoring.');
    const n = await tx.note.findUniqueOrThrow({ where: { id } });
    await tx.noteVersion.create({
      data: {
        noteId: id,
        authorId: uid,
        version: n.version,
        title: n.title,
        content: n.content,
        format: n.format,
      },
    });
    await tx.auditEvent.create({
      data: { noteId: id, userId: uid, action: 'version_restored', detail: String(version) },
    });
    return n;
  });
  await noteEvent(id, 'note:changed', { noteId: id, version: note.version });
  res.json({ note });
});
notesRouter.get('/:id/audit', async (req, res) => {
  const id = uuid.parse(req.params.id);
  await ownNote(req.session.userId!, id);
  res.json({
    events: await prisma.auditEvent.findMany({
      where: { noteId: id },
      include: { user: { select: authorSelect } },
      orderBy: { createdAt: 'desc' },
      take: 200,
    }),
  });
});
notesRouter.get('/:id/collaborators', async (req, res) => {
  const uid = req.session.userId!,
    id = uuid.parse(req.params.id);
  await ownNote(uid, id);
  const collaborators = await prisma.noteCollaborator.findMany({
    where: { noteId: id },
    include: { user: { select: { ...authorSelect, email: true } } },
  });
  const groups = await prisma.groupNote.findMany({
    where: { noteId: id },
    include: {
      group: {
        include: { members: { include: { user: { select: { ...authorSelect, email: true } } } } },
      },
    },
  });
  const displayed: any[] = [...collaborators];
  for (const link of groups)
    for (const member of link.group.members) {
      if (member.userId === uid || displayed.some((c) => c.userId === member.userId)) continue;
      const effective = await noteAccess(member.userId, id);
      displayed.push({
        id: `group-${member.userId}`,
        userId: member.userId,
        user: member.user,
        noteAccess: effective.noteAccess,
        chatAccess: effective.chatAccess,
        revoked: false,
      });
    }
  res.json({
    collaborators: displayed,
    groups: groups.map((g) => ({ ...g, group: { id: g.group.id, name: g.group.name } })),
  });
});
notesRouter.patch('/:id/collaborators/:userId', async (req, res) => {
  const id = uuid.parse(req.params.id),
    userId = uuid.parse(req.params.userId),
    uid = req.session.userId!;
  await ownNote(uid, id);
  if (userId === uid) throw new HttpError(400, 'Owners manage their own notes');
  const existing = await prisma.noteCollaborator.findUnique({
    where: { noteId_userId: { noteId: id, userId } },
  });
  if (!existing) await noteAccess(userId, id);
  const data = permissions.extend({ revoked: z.boolean().default(false) }).parse(req.body);
  await prisma.noteCollaborator.upsert({
    where: { noteId_userId: { noteId: id, userId } },
    create: { noteId: id, userId, ...data },
    update: data,
  });
  await prisma.auditEvent.create({
    data: {
      noteId: id,
      userId: uid,
      action: 'permissions_changed',
      detail: JSON.stringify({ userId, ...data }),
    },
  });
  accessChanged();
  res.json({ message: 'Permissions updated' });
});
notesRouter.post('/:id/invite', async (req, res) => {
  const uid = req.session.userId!,
    id = uuid.parse(req.params.id);
  await ownNote(uid, id);
  const d = permissions.extend({ identity: z.string().trim().min(1).max(254) }).parse(req.body);
  const user = await prisma.user.findFirst({
    where: { OR: [{ email: d.identity.toLowerCase() }, { username: d.identity.toLowerCase() }] },
  });
  if (!user) throw new HttpError(404, 'No registered user matches that email or username');
  if (user.id === uid) throw new HttpError(400, 'You already own this note');
  const collaborator = await prisma.$transaction(async (tx) => {
    const shared = await tx.noteCollaborator.upsert({
      where: { noteId_userId: { noteId: id, userId: user.id } },
      create: { noteId: id, userId: user.id, noteAccess: d.noteAccess, chatAccess: d.chatAccess },
      update: { revoked: false, noteAccess: d.noteAccess, chatAccess: d.chatAccess },
    });
    await tx.invitation.updateMany({
      where: { noteId: id, targetEmail: user.email, status: 'pending' },
      data: { status: 'accepted' },
    });
    await tx.auditEvent.create({
      data: {
        noteId: id,
        userId: uid,
        action: 'note_shared',
        detail: JSON.stringify({
          userId: user.id,
          noteAccess: d.noteAccess,
          chatAccess: d.chatAccess,
        }),
      },
    });
    return shared;
  });
  accessChanged();
  res.status(201).json({ collaborator, message: 'Note added to their shared workspace.' });
});
notesRouter.post('/:id/groups', async (req, res) => {
  const uid = req.session.userId!,
    id = uuid.parse(req.params.id);
  await ownNote(uid, id);
  const d = permissions.extend({ groupId: uuid }).parse(req.body);
  await groupAccess(uid, d.groupId, true);
  await prisma.groupNote.upsert({
    where: { groupId_noteId: { groupId: d.groupId, noteId: id } },
    create: { noteId: id, ...d },
    update: { noteAccess: d.noteAccess, chatAccess: d.chatAccess },
  });
  accessChanged();
  res.json({ message: 'Shared with group' });
});
notesRouter.delete('/:id/groups/:groupId', async (req, res) => {
  const id = uuid.parse(req.params.id);
  await ownNote(req.session.userId!, id);
  await prisma.groupNote.deleteMany({
    where: { noteId: id, groupId: uuid.parse(req.params.groupId) },
  });
  accessChanged();
  res.status(204).send();
});
notesRouter.post('/:id/transfer', async (req, res) => {
  const uid = req.session.userId!,
    id = uuid.parse(req.params.id),
    userId = uuid.parse(req.body.userId);
  await ownNote(uid, id);
  const collaborator = await prisma.noteCollaborator.findUnique({
    where: { noteId_userId: { noteId: id, userId } },
    include: { user: true },
  });
  if (!collaborator || collaborator.revoked)
    throw new HttpError(400, 'Select an active collaborator');
  await prisma.$transaction(async (tx) => {
    const moved = await tx.note.updateMany({
      where: { id, userId: uid },
      data: { userId, folderId: null, version: { increment: 1 } },
    });
    if (!moved.count) throw new HttpError(409, 'Ownership changed');
    await tx.noteCollaborator.delete({ where: { noteId_userId: { noteId: id, userId } } });
    await tx.noteCollaborator.upsert({
      where: { noteId_userId: { noteId: id, userId: uid } },
      create: { noteId: id, userId: uid, noteAccess: 'suggest', chatAccess: 'post' },
      update: { revoked: false, noteAccess: 'suggest', chatAccess: 'post' },
    });
    const n = await tx.note.findUniqueOrThrow({ where: { id } });
    await tx.noteVersion.create({
      data: {
        noteId: id,
        authorId: uid,
        version: n.version,
        title: n.title,
        content: n.content,
        format: n.format,
      },
    });
    await tx.auditEvent.create({
      data: { noteId: id, userId: uid, action: 'ownership_transferred', detail: userId },
    });
  });
  accessChanged();
  res.json({ message: 'Ownership transferred. You remain a collaborator.' });
});
notesRouter.post('/:id/suggestions', async (req, res) => {
  const uid = req.session.userId!,
    id = uuid.parse(req.params.id);
  const a = await noteAccess(uid, id);
  if (a.owner || a.noteAccess !== 'suggest')
    throw new HttpError(403, 'Suggested-edit permission required');
  const d = draft.extend({ baseVersion: z.number().int().positive() }).parse(req.body);
  revisionMatches(d.baseVersion, a.note.version);
  const suggestion = await prisma.suggestion.create({
    data: {
      noteId: id,
      authorId: uid,
      ...d,
      content: d.format === 'html' ? cleanHtml(d.content) : d.content,
    },
  });
  await prisma.auditEvent.create({
    data: { noteId: id, userId: uid, action: 'suggested', detail: suggestion.id },
  });
  await noteEvent(id, 'suggestion:changed', { noteId: id });
  res.status(201).json({ suggestion });
});
notesRouter.get('/:id/suggestions', async (req, res) => {
  const uid = req.session.userId!,
    id = uuid.parse(req.params.id);
  const a = await noteAccess(uid, id);
  res.json({
    suggestions: await prisma.suggestion.findMany({
      where: { noteId: id, ...(!a.owner ? { authorId: uid } : {}) },
      include: { author: { select: authorSelect } },
      orderBy: { createdAt: 'desc' },
    }),
  });
});
notesRouter.post('/:id/suggestions/:suggestionId/review', async (req, res) => {
  const uid = req.session.userId!,
    id = uuid.parse(req.params.id);
  await ownNote(uid, id);
  const action = z.enum(['approve', 'reject']).parse(req.body.action),
    sid = uuid.parse(req.params.suggestionId);
  await prisma.$transaction(async (tx) => {
    const s = await tx.suggestion.findFirst({ where: { id: sid, noteId: id, status: 'pending' } });
    if (!s) throw new HttpError(404, 'Pending suggestion not found');
    if (action === 'approve') {
      const changed = await tx.note.updateMany({
        where: { id, userId: uid, version: s.baseVersion, deletedAt: null },
        data: { title: s.title, content: s.content, format: s.format, version: { increment: 1 } },
      });
      if (!changed.count)
        throw new HttpError(
          409,
          'The original changed. Ask the collaborator to review the latest version and resubmit.',
        );
      const n = await tx.note.findUniqueOrThrow({ where: { id } });
      await tx.noteVersion.create({
        data: {
          noteId: id,
          authorId: s.authorId,
          version: n.version,
          title: n.title,
          content: n.content,
          format: n.format,
        },
      });
    }
    const reviewed = await tx.suggestion.updateMany({
      where: { id: sid, status: 'pending' },
      data: { status: action === 'approve' ? 'approved' : 'rejected', reviewedAt: new Date() },
    });
    if (!reviewed.count) throw new HttpError(409, 'Suggestion already reviewed');
    await tx.auditEvent.create({
      data: {
        noteId: id,
        userId: uid,
        action: action === 'approve' ? 'suggestion_merged' : 'suggestion_rejected',
        detail: sid,
      },
    });
  });
  await noteEvent(id, 'note:changed', { noteId: id });
  res.json({ message: 'Suggestion reviewed' });
});
