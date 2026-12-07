import { z } from 'zod';

// Shared rules.
const titleSchema = z
  .string()
  .trim()
  .min(1, 'Enter a note title')
  .max(200, 'Title must be 200 characters or fewer');

const contentSchema = z.string().max(10000, 'Note must contain no more than 10,000 characters');

const folderIdSchema = z.uuid('Provide a valid folder ID').nullable();

// CREATE A NOTE
export const createNoteSchema = z.object({
  title: titleSchema.default('Untitled'),
  content: contentSchema.default(''),
  folderId: folderIdSchema.default(null),
});

// UPDATE A NOTE
export const updateNoteSchema = z
  .object({
    title: titleSchema,
    content: contentSchema,
    folderId: folderIdSchema,
  })
  .partial()
  .strict()
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: 'Provide at least one field to update',
  });

// SEARCH AND FILTER NOTES
export const listNotesSchema = z.object({
  q: z.string().trim().max(200, 'Search must contain no more than 200 characters').default(''),

  folderId: z.union([z.uuid('Provide a valid folder ID'), z.literal('unfiled')]).optional(),
});
