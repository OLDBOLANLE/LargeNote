import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { z, ZodError } from 'zod';
import { Prisma } from './generated/prisma/client.js';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sessionMiddleware } from './lib/session.js';
import { prisma } from './lib/prisma.js';
import { HttpError, uuid } from './lib/security.js';
import { roomAccess } from './lib/access.js';
import { requireAuth } from './middleware/requireAuth.js';
import { authRouter } from './routes/auth.js';
import { foldersRouter } from './routes/folders.js';
import { notesRouter } from './routes/notes.js';
import { preferencesRouter } from './routes/preferences.js';
import { groupsRouter, invitationsRouter } from './routes/groups.js';
import { attachmentsRouter } from './routes/attachments.js';
export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  if (process.env.TRUST_PROXY === '1') app.set('trust proxy', 1);
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com'],
          imgSrc: ["'self'", 'data:', 'blob:', 'https://images.unsplash.com'],
          connectSrc: ["'self'", 'ws:', 'wss:'],
          upgradeInsecureRequests: process.env.NODE_ENV === 'production' ? [] : null,
        },
      },
    }),
  );
  app.use(
    '/api',
    rateLimit({ windowMs: 60_000, limit: 600, standardHeaders: true, legacyHeaders: false }),
  );
  app.use((req, res, next) => {
    if (
      !['GET', 'HEAD', 'OPTIONS'].includes(req.method) &&
      req.headers.origin &&
      req.headers.origin !== (process.env.APP_URL ?? 'http://localhost:5173')
    ) {
      res.status(403).json({ message: 'Request origin is not allowed' });
      return;
    }
    next();
  });
  app.use(express.json({ limit: '2mb' }));
  app.use(sessionMiddleware);
  app.use('/api/auth', authRouter);
  app.use('/api/folders', foldersRouter);
  app.use('/api/notes', notesRouter);
  app.use('/api/preferences', preferencesRouter);
  app.use('/api/groups', groupsRouter);
  app.use('/api/invitations', invitationsRouter);
  app.use('/api', attachmentsRouter);
  app.get('/api/discussions/:type/:id/messages', requireAuth, async (req, res) => {
    const type = z.enum(['note', 'group']).parse(req.params.type),
      id = uuid.parse(req.params.id);
    await roomAccess(req.session.userId!, type, id);
    const before = req.query.before ? z.coerce.date().parse(req.query.before) : undefined;
    const messages = await prisma.chatMessage.findMany({
      where: {
        ...(type === 'note' ? { noteId: id } : { groupId: id }),
        ...(before ? { createdAt: { lt: before } } : {}),
      },
      include: { user: { select: { id: true, username: true } } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 100,
    });
    res.json({ messages: messages.reverse(), hasMore: messages.length === 100 });
  });
  app.get('/api/health', (_req, res) => res.json({ status: 'ok', service: 'LARGENOTE' }));
  app.get('/api/health/database', async (_req, res) => {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ok' });
  });
  app.use('/api', (_req, res) => res.status(404).json({ message: 'Endpoint not found' }));
  if (process.env.NODE_ENV === 'production' || process.env.SERVE_CLIENT === 'true') {
    const client = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');
    app.use(express.static(client));
    app.get('/{*path}', (_req, res) => res.sendFile(path.join(client, 'index.html')));
  }
  app.use(
    (error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
      if (error instanceof ZodError) {
        res
          .status(400)
          .json({ message: error.issues[0]?.message ?? 'Invalid input', errors: error.flatten() });
        return;
      }
      if (error instanceof HttpError) {
        res.status(error.status).json({ message: error.message });
        return;
      }
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2002') {
          res.status(409).json({ message: 'That email or username is already in use' });
          return;
        }
        if (error.code === 'P2025') {
          res.status(404).json({ message: 'Record not found' });
          return;
        }
      }
      if (error instanceof Error && 'code' in error && error.code === 'LIMIT_FILE_SIZE') {
        res.status(413).json({ message: 'Attachment must be 10 MB or smaller' });
        return;
      }
      if (error instanceof SyntaxError) {
        res.status(400).json({ message: 'Invalid JSON' });
        return;
      }
      console.error(error);
      res.status(500).json({ message: 'The server could not complete this request' });
    },
  );
  return app;
}
