import sanitize from 'sanitize-html';
import { z } from 'zod';
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export const uuid = z.uuid();
export const permissions = z.object({
  noteAccess: z.enum(['read', 'suggest']),
  chatAccess: z.enum(['none', 'read', 'post']),
});
export const identitySelect = {
  id: true,
  email: true,
  username: true,
  emailVerifiedAt: true,
  createdAt: true,
} as const;
export const cleanHtml = (html: string) =>
  sanitize(html, {
    allowedTags: [
      'p',
      'br',
      'strong',
      'em',
      'u',
      's',
      'h1',
      'h2',
      'h3',
      'ul',
      'ol',
      'li',
      'blockquote',
      'pre',
      'code',
      'a',
      'hr',
    ],
    allowedAttributes: { a: ['href', 'target', 'rel'] },
    allowedSchemes: ['http', 'https', 'mailto'],
    transformTags: { a: sanitize.simpleTransform('a', { rel: 'noopener noreferrer nofollow' }) },
  });
export function revisionMatches(expected: number, current: number) {
  if (expected !== current)
    throw new HttpError(
      409,
      'This note changed elsewhere. Keep your draft and compare it with the latest version before saving.',
    );
}
