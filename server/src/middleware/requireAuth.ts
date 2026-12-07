import type { RequestHandler } from 'express';
import { prisma } from '../lib/prisma.js';
export const requireAuth: RequestHandler = async (req, res, next) => {
  const id = req.session.userId;
  if (!id) {
    res.status(401).json({ message: 'Please log in' });
    return;
  }
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user || user.authVersion !== (req.session.authVersion ?? -1)) {
    res.status(401).json({ message: 'Session expired. Please log in again' });
    return;
  }
  if (!user.emailVerifiedAt) {
    res
      .status(403)
      .json({
        message: 'Verify your email before opening the workspace',
        code: 'EMAIL_UNVERIFIED',
      });
    return;
  }
  next();
};
