import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { createFolderSchema, renameFolderSchema } from '../validators/folders.js';

export const foldersRouter = Router();

// Require login for every folder endpoint.
foldersRouter.use(requireAuth);

// LIST FOLDERS
foldersRouter.get('/', async (request, response) => {
  const userId = request.session.userId;

  if (!userId) {
    response.status(401).json({
      message: 'Please log in',
    });

    return;
  }

  try {
    const folders = await prisma.folder.findMany({
      where: {
        userId,
      },
      orderBy: {
        name: 'asc',
      },
    });

    response.json({ folders });
  } catch (error) {
    console.error('Could not load folders:', error);

    response.status(500).json({
      message: 'Could not load your folders',
    });
  }
});

// CREATE A FOLDER
foldersRouter.post('/', async (request, response) => {
  const userId = request.session.userId;

  if (!userId) {
    response.status(401).json({
      message: 'Please log in',
    });

    return;
  }

  const result = createFolderSchema.safeParse(request.body);

  if (!result.success) {
    response.status(400).json({
      message: 'Invalid folder details',
      errors: result.error.flatten().fieldErrors,
    });

    return;
  }

  try {
    const folder = await prisma.folder.create({
      data: {
        name: result.data.name,
        userId,
      },
    });

    response.status(201).json({ folder });
  } catch (error) {
    console.error('Could not create folder:', error);

    response.status(500).json({
      message: 'Could not create the folder',
    });
  }
});

// RENAME A FOLDER
foldersRouter.patch('/:id', async (request, response) => {
  const userId = request.session.userId;

  if (!userId) {
    response.status(401).json({
      message: 'Please log in',
    });

    return;
  }

  const idResult = z.uuid().safeParse(request.params.id);
  const result = renameFolderSchema.safeParse(request.body);

  if (!idResult.success || !result.success) {
    response.status(400).json({
      message: 'Provide a valid folder ID and name',
    });

    return;
  }

  try {
    const updated = await prisma.folder.updateMany({
      where: {
        id: idResult.data,
        userId,
      },
      data: {
        name: result.data.name,
      },
    });

    if (updated.count === 0) {
      response.status(404).json({
        message: 'Folder not found',
      });

      return;
    }

    response.json({
      message: 'Folder renamed successfully',
    });
  } catch (error) {
    console.error('Could not rename folder:', error);

    response.status(500).json({
      message: 'Could not rename the folder',
    });
  }
});

// DELETE A FOLDER
foldersRouter.delete('/:id', async (request, response) => {
  const userId = request.session.userId;

  if (!userId) {
    response.status(401).json({
      message: 'Please log in',
    });

    return;
  }

  const idResult = z.uuid().safeParse(request.params.id);

  if (!idResult.success) {
    response.status(400).json({
      message: 'Provide a valid folder ID',
    });

    return;
  }

  try {
    const deleted = await prisma.folder.deleteMany({
      where: {
        id: idResult.data,
        userId,
      },
    });

    if (deleted.count === 0) {
      response.status(404).json({
        message: 'Folder not found',
      });

      return;
    }

    response.status(204).send();
  } catch (error) {
    console.error('Could not delete folder:', error);

    response.status(500).json({
      message: 'Could not delete the folder',
    });
  }
});
