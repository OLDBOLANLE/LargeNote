import { randomBytes, createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import nodemailer from 'nodemailer';
import { prisma } from './prisma.js';
export const hashToken = (value: string) => createHash('sha256').update(value).digest('hex');
export async function sendMail(to: string, subject: string, text: string) {
  if (process.env.SMTP_HOST) {
    const transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT ?? 587),
      secure: process.env.SMTP_SECURE === 'true',
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
        : undefined,
    });
    await transport.sendMail({
      from: process.env.MAIL_FROM ?? 'LARGENOTE <no-reply@localhost>',
      to,
      subject,
      text,
    });
  } else {
    if (process.env.NODE_ENV === 'production') throw new Error('SMTP is required in production');
    const dir = path.resolve(process.env.DEV_MAIL_DIR ?? '.local-mail');
    await mkdir(dir, { recursive: true });
    await writeFile(
      path.join(dir, `${Date.now()}-${randomBytes(5).toString('hex')}.json`),
      JSON.stringify({ to, subject, text }, null, 2),
      { mode: 0o600 },
    );
  }
}
export async function issueToken(userId: string, email: string, kind: 'verify' | 'reset') {
  const token = randomBytes(32).toString('hex');
  await prisma.authToken.create({
    data: {
      userId,
      kind,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + (kind === 'reset' ? 30 * 60_000 : 24 * 60 * 60_000)),
    },
  });
  const link = `${process.env.APP_URL ?? 'http://localhost:5173'}/${kind === 'reset' ? 'reset-password' : 'verify-email'}?token=${token}`;
  await sendMail(
    email,
    kind === 'reset' ? 'Reset your LARGENOTE password' : 'Verify your LARGENOTE email',
    `${kind === 'reset' ? 'Reset your password' : 'Verify your email'}: ${link}\nIf you did not request this, ignore this email.`,
  );
}
