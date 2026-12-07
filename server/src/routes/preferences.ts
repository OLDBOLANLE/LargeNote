import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAuth } from '../middleware/requireAuth.js';
export const preferencesRouter = Router();
preferencesRouter.use(requireAuth);
const defaults = {
  themeMode: 'dark',
  darkBackground: '#041c16',
  lightBackground: '#f1f8f3',
  accentColor: '#6ee7b7',
};
const color = z.string().regex(/^#[a-fA-F0-9]{6}$/);
const schema = z
  .object({
    themeMode: z.enum(['dark', 'light', 'system']),
    darkBackground: color,
    lightBackground: color,
    accentColor: color,
  })
  .partial()
  .strict();
preferencesRouter.get('/', async (req, res) => {
  res.json({
    preferences:
      (await prisma.userPreferences.findUnique({ where: { userId: req.session.userId! } })) ??
      defaults,
  });
});
preferencesRouter.patch('/', async (req, res) => {
  const data = schema.parse(req.body),
    userId = req.session.userId!;
  res.json({
    preferences: await prisma.userPreferences.upsert({
      where: { userId },
      create: { userId, ...data },
      update: data,
    }),
  });
});
