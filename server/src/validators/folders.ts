import { z } from 'zod';

export const createFolderSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Enter a folder name')
    .max(100, 'Folder name must be 100 characters or fewer'),
});

export const renameFolderSchema = createFolderSchema;
