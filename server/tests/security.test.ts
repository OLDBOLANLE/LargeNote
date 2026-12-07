import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanHtml, revisionMatches, HttpError } from '../src/lib/security.js';
import { registerSchema } from '../src/validators/auth.js';
test('rich text removes scripts, event handlers and javascript links while keeping formatting', () => {
  const html = cleanHtml(
    '<p onclick="steal()">Hello <strong>world</strong></p><script>steal()</script><a href="javascript:steal()">bad</a><a href="https://example.com">good</a>',
  );
  assert(!html.includes('steal'));
  assert(html.includes('<strong>world</strong>'));
  assert(html.includes('https://example.com'));
  assert(html.includes('noopener'));
});
test('optimistic version guard rejects stale versions', () => {
  assert.doesNotThrow(() => revisionMatches(4, 4));
  assert.throws(
    () => revisionMatches(3, 4),
    (e: unknown) => e instanceof HttpError && e.status === 409,
  );
});
test('registration normalizes identities and accepts five-character passwords', () => {
  const data = registerSchema.parse({
    email: ' User@Example.com ',
    username: ' Reader_One ',
    phoneNumber: '+2348012345678',
    password: 'abcde',
  });
  assert.equal(data.username, 'reader_one');
  assert.equal(data.email, 'user@example.com');
  assert.equal(data.password, 'abcde');
  assert.equal(registerSchema.safeParse({ ...data, password: 'abcd' }).success, false);
});
