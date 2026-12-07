import { Router } from 'express';
import * as argon2 from 'argon2';
import { z } from 'zod';
import { rateLimit } from 'express-rate-limit';
import { prisma } from '../lib/prisma.js';
import { registerSchema, loginSchema } from '../validators/auth.js';
import { identitySelect, HttpError } from '../lib/security.js';
import { hashToken, issueToken, sendMail } from '../lib/mail.js';
import { randomBytes } from 'node:crypto';
import { removeFiles } from '../lib/storage.js';
import { requireAuth } from '../middleware/requireAuth.js';
export const authRouter = Router();
authRouter.use(
  rateLimit({ windowMs: 15 * 60_000, limit: 150, standardHeaders: true, legacyHeaders: false }),
);
const emailSchema = z.email().transform((s) => s.toLowerCase());
authRouter.post('/register', async (req, res) => {
  const d = registerSchema.parse(req.body);
  const user = await prisma.user.create({
    data: {
      email: d.email,
      username: d.username,
      phoneNumber: d.phoneNumber,
      passwordHash: await argon2.hash(d.password, { type: argon2.argon2id }),
    },
    select: identitySelect,
  });
  try {
    await issueToken(user.id, user.email, 'verify');
  } catch (error) {
    console.error('Verification delivery failed', error);
    res
      .status(201)
      .json({
        user,
        message: 'Account created, but email delivery failed. Use resend verification.',
      });
    return;
  }
  res.status(201).json({ user, message: 'Account created. Verify your email, then log in.' });
});
authRouter.post('/login', async (req, res) => {
  const d = loginSchema.parse(req.body);
  const user = await prisma.user.findUnique({ where: { email: d.email } });
  if (!user || !(await argon2.verify(user.passwordHash, d.password)))
    throw new HttpError(401, 'Incorrect email or password');
  await new Promise<void>((resolve, reject) =>
    req.session.regenerate((e) => (e ? reject(e) : resolve())),
  );
  req.session.userId = user.id;
  req.session.authVersion = user.authVersion;
  await new Promise<void>((resolve, reject) =>
    req.session.save((e) => (e ? reject(e) : resolve())),
  );
  res.json({
    user: {
      id: user.id,
      email: user.email,
      username: user.username,
      emailVerifiedAt: user.emailVerifiedAt,
      createdAt: user.createdAt,
    },
  });
});
authRouter.get('/me', async (req, res) => {
  const user = req.session.userId
    ? await prisma.user.findUnique({ where: { id: req.session.userId } })
    : null;
  if (!user || user.authVersion !== req.session.authVersion)
    throw new HttpError(401, 'Please log in');
  res.json({
    user: {
      id: user.id,
      email: user.email,
      username: user.username,
      emailVerifiedAt: user.emailVerifiedAt,
      createdAt: user.createdAt,
    },
  });
});
authRouter.post('/logout', async (req, res) => {
  await new Promise<void>((resolve, reject) =>
    req.session.destroy((e) => (e ? reject(e) : resolve())),
  );
  res.clearCookie('notepad.sid', {
    path: '/',
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
  });
  res.json({ message: 'Logged out' });
});
authRouter.post(
  '/resend-verification',
  rateLimit({ windowMs: 60_000, limit: 3 }),
  async (req, res) => {
    const email = emailSchema.parse(req.body.email);
    const user = await prisma.user.findUnique({ where: { email } });
    if (user && !user.emailVerifiedAt) await issueToken(user.id, user.email, 'verify');
    res.json({ message: 'If that account needs verification, an email has been sent.' });
  },
);
authRouter.post('/forgot-password', rateLimit({ windowMs: 60_000, limit: 3 }), async (req, res) => {
  const email = emailSchema.parse(req.body.email);
  const user = await prisma.user.findUnique({ where: { email } });
  if (user) await issueToken(user.id, user.email, 'reset');
  res.json({ message: 'If that account exists, a reset email has been sent.' });
});
authRouter.post('/verify-email', async (req, res) => {
  const token = z.string().length(64).parse(req.body.token);
  await prisma.$transaction(async (tx) => {
    const entry = await tx.authToken.findUnique({ where: { tokenHash: hashToken(token) } });
    if (!entry || entry.kind !== 'verify' || entry.expiresAt < new Date())
      throw new HttpError(400, 'Invalid or expired verification link');
    const used = await tx.authToken.deleteMany({ where: { id: entry.id } });
    if (!used.count) throw new HttpError(400, 'Link already used');
    await tx.user.update({ where: { id: entry.userId }, data: { emailVerifiedAt: new Date() } });
  });
  res.json({ message: 'Email verified. You can now open your workspace.' });
});
authRouter.post('/reset-password', async (req, res) => {
  const d = z
    .object({ token: z.string().length(64), password: z.string().min(5).max(128) })
    .parse(req.body);
  const passwordHash = await argon2.hash(d.password, { type: argon2.argon2id });
  await prisma.$transaction(async (tx) => {
    const entry = await tx.authToken.findUnique({ where: { tokenHash: hashToken(d.token) } });
    if (!entry || entry.kind !== 'reset' || entry.expiresAt < new Date())
      throw new HttpError(400, 'Invalid or expired reset link');
    const used = await tx.authToken.deleteMany({ where: { id: entry.id } });
    if (!used.count) throw new HttpError(400, 'Link already used');
    await tx.user.update({
      where: { id: entry.userId },
      data: { passwordHash, authVersion: { increment: 1 } },
    });
    await tx.authToken.deleteMany({ where: { userId: entry.userId, kind: 'reset' } });
  });
  res.json({ message: 'Password changed. Log in with your new password.' });
});
authRouter.post(
  '/account-deletion-request',
  requireAuth,
  rateLimit({ windowMs: 60_000, limit: 2 }),
  async (req, res) => {
    const uid = req.session.userId!;
    const user = await prisma.user.findUniqueOrThrow({ where: { id: uid } });
    if (!(await argon2.verify(user.passwordHash, z.string().parse(req.body.password))))
      throw new HttpError(401, 'Incorrect password');
    const notes = await prisma.note.findMany({
      where: { userId: uid },
      include: {
        collaborators: { where: { revoked: false }, include: { user: true } },
        groups: { include: { group: { include: { members: { include: { user: true } } } } } },
      },
    });
    const groups = await prisma.group.findMany({
      where: { ownerId: uid },
      include: { members: { include: { user: true } } },
    });
    const recipients = new Set<string>();
    for (const note of notes) {
      for (const c of note.collaborators) recipients.add(c.user.email);
      for (const link of note.groups)
        for (const m of link.group.members) recipients.add(m.user.email);
    }
    for (const g of groups) for (const m of g.members) recipients.add(m.user.email);
    recipients.delete(user.email);
    for (const email of recipients)
      await sendMail(
        email,
        'LARGENOTE ownership handover notice',
        `${user.username ?? user.email} requested account deletion. Their owned shared notes and groups must be transferred or explicitly deleted before the account can be removed. Discuss the handover in LARGENOTE.`,
      );
    await prisma.authToken.create({
      data: {
        userId: uid,
        kind: 'delete-request',
        tokenHash: hashToken(randomBytes(32).toString('hex')),
        expiresAt: new Date(Date.now() + 7 * 86400000),
      },
    });
    for (const n of notes)
      if (n.collaborators.length || n.groups.length)
        await prisma.auditEvent.create({
          data: {
            noteId: n.id,
            userId: uid,
            action: 'account_deletion_requested',
            detail: 'Collaborators notified; ownership must be resolved',
          },
        });
    res.json({
      message: `Handover notices prepared for ${recipients.size} collaborators. Transfer or delete shared notes and groups, then confirm account deletion within seven days.`,
    });
  },
);
authRouter.delete('/account', requireAuth, async (req, res) => {
  const id = req.session.userId!;
  const password = z.string().parse(req.body.password);
  const user = await prisma.user.findUniqueOrThrow({ where: { id } });
  if (!(await argon2.verify(user.passwordHash, password)))
    throw new HttpError(401, 'Incorrect password');
  const files = await prisma.attachment.findMany({
    where: { note: { userId: id } },
    select: { storageKey: true },
  });
  await prisma.$transaction(async (tx) => {
    if (
      !(await tx.authToken.findFirst({
        where: { userId: id, kind: 'delete-request', expiresAt: { gt: new Date() } },
      }))
    )
      throw new HttpError(409, 'Request account deletion and notify collaborators first.');
    const groups = await tx.group.count({ where: { ownerId: id } });
    const shared = await tx.note.count({
      where: {
        userId: id,
        OR: [
          { collaborators: { some: { revoked: false } } },
          { groups: { some: {} } },
          { invitations: { some: { status: 'pending' } } },
        ],
      },
    });
    if (groups || shared)
      throw new HttpError(
        409,
        'Transfer or delete your owned groups and shared notes before deleting your account. Notify collaborators through their discussions first.',
      );
    await tx.user.delete({ where: { id } });
  });
  await removeFiles(files.map((f) => f.storageKey));
  await new Promise<void>((resolve, reject) =>
    req.session.destroy((e) => (e ? reject(e) : resolve())),
  );
  res.clearCookie('notepad.sid', { path: '/' });
  res.json({ message: 'Account deleted' });
});
