import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import { mkdir, writeFile, unlink } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { prisma } from '../lib/prisma.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { ownNote, noteAccess } from '../lib/access.js';
import { uuid, HttpError } from '../lib/security.js';
export const attachmentsRouter = Router();
attachmentsRouter.use(requireAuth);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
});
const directory = path.resolve(process.env.UPLOAD_DIR ?? 'uploads');
attachmentsRouter.get('/notes/:id/attachments', async (req, res) => {
  const id = uuid.parse(req.params.id);
  await noteAccess(req.session.userId!, id);
  res.json({
    attachments: await prisma.attachment.findMany({
      where: { noteId: id },
      select: { id: true, filename: true, size: true, mimeType: true, createdAt: true },
    }),
  });
});
attachmentsRouter.post(
  '/notes/:id/attachments',
  async (req, res, next) => {
    await ownNote(req.session.userId!, uuid.parse(req.params.id));
    next();
  },
  upload.single('file'),
  async (req, res) => {
    const id = uuid.parse(req.params.id),
      file = req.file;
    if (!file) throw new HttpError(400, 'Choose a file');
    const filename = path
      .basename(file.originalname.replaceAll('\\', '/'))
      .replace(/[\x00-\x1f]/g, '')
      .slice(0, 180);
    if (!/\.(pdf|txt|md|png|jpe?g|webp|gif|zip|docx|xlsx|csv)$/i.test(filename))
      throw new HttpError(400, 'Allowed: PDF, text, Markdown, images, ZIP, DOCX, XLSX, CSV');
    const storageKey = randomUUID();
    await mkdir(directory, { recursive: true });
    await writeFile(path.join(directory, storageKey), file.buffer, { mode: 0o600 });
    try {
      const attachment = await prisma.attachment.create({
        data: {
          noteId: id,
          userId: req.session.userId!,
          filename,
          storageKey,
          mimeType: 'application/octet-stream',
          size: file.size,
        },
      });
      res
        .status(201)
        .json({
          attachment: { id: attachment.id, filename: attachment.filename, size: attachment.size },
        });
    } catch (error) {
      await unlink(path.join(directory, storageKey)).catch(() => {});
      throw error;
    }
  },
);
attachmentsRouter.get('/attachments/:id', async (req, res) => {
  const file = await prisma.attachment.findUnique({ where: { id: uuid.parse(req.params.id) } });
  if (!file) throw new HttpError(404, 'Attachment not found');
  await noteAccess(req.session.userId!, file.noteId);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.download(path.join(directory, file.storageKey), file.filename);
});
attachmentsRouter.delete('/attachments/:id', async (req, res) => {
  const file = await prisma.attachment.findUnique({ where: { id: uuid.parse(req.params.id) } });
  if (!file) throw new HttpError(404, 'Attachment not found');
  await ownNote(req.session.userId!, file.noteId);
  await prisma.attachment.delete({ where: { id: file.id } });
  await unlink(path.join(directory, file.storageKey)).catch(() => {});
  res.status(204).send();
});
