import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { groupAccess, noteAccess } from '../lib/access.js';
import { HttpError, uuid } from '../lib/security.js';
import { accessChanged } from '../lib/realtime.js';
import { sendMail } from '../lib/mail.js';
export const groupsRouter = Router();
groupsRouter.use(requireAuth);
const name = z.string().trim().min(1).max(100);
groupsRouter.get('/', async (req, res) => {
  const uid = req.session.userId!;
  const groups = await prisma.group.findMany({
    where: { members: { some: { userId: uid } } },
    include: {
      members: { include: { user: { select: { id: true, username: true, email: true } } } },
      notes: { include: { note: { select: { id: true, title: true, deletedAt: true } } } },
    },
    orderBy: { name: 'asc' },
  });
  for (const group of groups) {
    const allowed = [];
    for (const link of group.notes) {
      try {
        await noteAccess(uid, link.noteId);
        allowed.push(link);
      } catch {}
    }
    group.notes = allowed;
  }
  res.json({ groups });
});
groupsRouter.post('/', async (req, res) => {
  const uid = req.session.userId!;
  const group = await prisma.group.create({
    data: {
      name: name.parse(req.body.name),
      ownerId: uid,
      members: { create: { userId: uid, isAdmin: true } },
    },
  });
  res.status(201).json({ group });
});
groupsRouter.patch('/:id', async (req, res) => {
  const id = uuid.parse(req.params.id);
  await groupAccess(req.session.userId!, id, true);
  res.json({
    group: await prisma.group.update({ where: { id }, data: { name: name.parse(req.body.name) } }),
  });
});
groupsRouter.post('/:id/invite', async (req, res) => {
  const uid = req.session.userId!,
    id = uuid.parse(req.params.id);
  await groupAccess(uid, id, true);
  const identity = z.string().trim().min(1).max(254).parse(req.body.identity).toLowerCase();
  const user = await prisma.user.findFirst({
    where: { OR: [{ email: identity }, { username: identity }] },
  });
  if (!user) throw new HttpError(404, 'Registered user not found');
  if (
    await prisma.groupMember.findUnique({
      where: { groupId_userId: { groupId: id, userId: user.id } },
    })
  )
    throw new HttpError(409, 'That user is already a member');
  const invitation = await prisma.invitation.create({
    data: {
      inviterId: uid,
      targetEmail: user.email,
      groupId: id,
      expiresAt: new Date(Date.now() + 7 * 86400000),
    },
  });
  await sendMail(
    user.email,
    'LARGENOTE group invitation',
    `A group invitation is waiting at ${process.env.APP_URL ?? 'http://localhost:5173'}/app`,
  );
  res.status(201).json({ invitation });
});
groupsRouter.patch('/:id/members/:userId', async (req, res) => {
  const uid = req.session.userId!,
    id = uuid.parse(req.params.id),
    userId = uuid.parse(req.params.userId);
  const group = await groupAccess(uid, id, true);
  const data = z
    .object({
      isAdmin: z.boolean().optional(),
      chatAccess: z.enum(['none', 'read', 'post']).optional(),
    })
    .strict()
    .parse(req.body);
  if (data.isAdmin !== undefined && group.ownerId !== uid)
    throw new HttpError(403, 'Only the owner can appoint administrators');
  if (userId === group.ownerId)
    throw new HttpError(400, 'The owner always manages the group and discussion');
  const target = group.members.find((m) => m.userId === userId);
  if (target?.isAdmin && group.ownerId !== uid)
    throw new HttpError(403, 'Only the owner can change another administrator');
  await prisma.groupMember.update({ where: { groupId_userId: { groupId: id, userId } }, data });
  accessChanged();
  res.json({ message: 'Member permissions updated' });
});
groupsRouter.delete('/:id/members/:userId', async (req, res) => {
  const uid = req.session.userId!,
    id = uuid.parse(req.params.id),
    userId = uuid.parse(req.params.userId);
  const group = await groupAccess(uid, id);
  if (
    userId !== uid &&
    group.ownerId !== uid &&
    !group.members.some((m) => m.userId === uid && m.isAdmin)
  )
    throw new HttpError(403, 'Administrator access required');
  if (userId === group.ownerId) throw new HttpError(409, 'Transfer ownership before leaving');
  const target = group.members.find((m) => m.userId === userId);
  if (target?.isAdmin && uid !== group.ownerId && uid !== userId)
    throw new HttpError(403, 'Only the owner can remove another administrator');
  await prisma.groupMember.deleteMany({ where: { groupId: id, userId } });
  accessChanged();
  res.status(204).send();
});
groupsRouter.post('/:id/transfer', async (req, res) => {
  const uid = req.session.userId!,
    id = uuid.parse(req.params.id),
    userId = uuid.parse(req.body.userId);
  const group = await groupAccess(uid, id);
  if (group.ownerId !== uid) throw new HttpError(403, 'Only the owner can transfer ownership');
  if (!group.members.some((m) => m.userId === userId))
    throw new HttpError(400, 'Choose an existing group member');
  await prisma.$transaction([
    prisma.group.update({ where: { id }, data: { ownerId: userId } }),
    prisma.groupMember.update({
      where: { groupId_userId: { groupId: id, userId } },
      data: { isAdmin: true },
    }),
  ]);
  accessChanged();
  res.json({ message: 'Group ownership transferred' });
});
groupsRouter.delete('/:id', async (req, res) => {
  const uid = req.session.userId!,
    id = uuid.parse(req.params.id);
  const group = await groupAccess(uid, id);
  if (group.ownerId !== uid) throw new HttpError(403, 'Only the owner can delete this group');
  await prisma.group.delete({ where: { id } });
  accessChanged();
  res.status(204).send();
});
export const invitationsRouter = Router();
invitationsRouter.use(requireAuth);
invitationsRouter.get('/', async (req, res) => {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: req.session.userId! } });
  res.json({
    invitations: await prisma.invitation.findMany({
      where: { targetEmail: user.email, status: 'pending', expiresAt: { gt: new Date() } },
      include: {
        inviter: { select: { username: true } },
        note: { select: { id: true, title: true } },
        group: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    }),
  });
});
invitationsRouter.post('/:id/respond', async (req, res) => {
  const uid = req.session.userId!,
    id = uuid.parse(req.params.id),
    action = z.enum(['accept', 'decline']).parse(req.body.action);
  const user = await prisma.user.findUniqueOrThrow({ where: { id: uid } });
  await prisma.$transaction(async (tx) => {
    const invite = await tx.invitation.findFirst({
      where: { id, targetEmail: user.email, status: 'pending', expiresAt: { gt: new Date() } },
    });
    if (!invite) throw new HttpError(404, 'Invitation not found or expired');
    const taken = await tx.invitation.updateMany({
      where: { id, status: 'pending' },
      data: { status: action === 'accept' ? 'accepted' : 'declined' },
    });
    if (!taken.count) throw new HttpError(409, 'Invitation already handled');
    if (action === 'accept') {
      if (invite.noteId) {
        const note = await tx.note.findUniqueOrThrow({ where: { id: invite.noteId } });
        if (note.userId !== invite.inviterId || note.deletedAt)
          throw new HttpError(409, 'This invitation is no longer valid');
        await tx.noteCollaborator.upsert({
          where: { noteId_userId: { noteId: invite.noteId, userId: uid } },
          create: {
            noteId: invite.noteId,
            userId: uid,
            noteAccess: invite.noteAccess,
            chatAccess: invite.chatAccess,
          },
          update: { revoked: false, noteAccess: invite.noteAccess, chatAccess: invite.chatAccess },
        });
      }
      if (invite.groupId) {
        const authorized = await tx.groupMember.findUnique({
          where: { groupId_userId: { groupId: invite.groupId, userId: invite.inviterId } },
        });
        if (!authorized?.isAdmin)
          throw new HttpError(409, 'The inviter is no longer an administrator');
        await tx.groupMember.upsert({
          where: { groupId_userId: { groupId: invite.groupId, userId: uid } },
          create: { groupId: invite.groupId, userId: uid },
          update: {},
        });
      }
    }
  });
  accessChanged();
  res.json({ message: action === 'accept' ? 'Invitation accepted' : 'Invitation declined' });
});
