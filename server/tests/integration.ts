import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { io } from 'socket.io-client';
const base = process.env.TEST_URL ?? 'http://127.0.0.1:3001';
const stamp = Date.now();
let checks = 0;
type Account = { email: string; username: string; cookie: string; id: string; password: string };
async function call(
  path: string,
  method = 'GET',
  body?: unknown,
  account?: Account,
  expected = 200,
) {
  const r = await fetch(base + '/api' + path, {
    method,
    headers: {
      ...(account ? { Cookie: account.cookie } : {}),
      ...(body !== undefined && !(body instanceof FormData)
        ? { 'Content-Type': 'application/json' }
        : {}),
    },
    body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
  });
  const data = await r.json().catch(() => null);
  assert.equal(r.status, expected, `${method} ${path}: ${r.status} ${JSON.stringify(data)}`);
  checks++;
  return { data, response: r };
}
async function tokenFor(email: string, kind: string) {
  const files = await readdir(path.resolve('.local-mail'));
  for (const file of files.reverse()) {
    const d = JSON.parse(await readFile(path.join('.local-mail', file), 'utf8'));
    if (d.to === email && d.subject.toLowerCase().includes(kind)) {
      const token = /token=([a-f0-9]{64})/.exec(d.text)?.[1];
      if (token) return token;
    }
  }
  throw new Error('Development email not found');
}
async function signup(label: string) {
  const email = `${label}-${stamp}@example.com`,
    username = `${label}_${stamp}`;
  const a: Account = { email, username, cookie: '', id: '', password: 'abcde' };
  const reg = await call(
    '/auth/register',
    'POST',
    { email, username, phoneNumber: '+2348012345678', password: a.password },
    undefined,
    201,
  );
  a.id = reg.data.user.id;
  const login = await call('/auth/login', 'POST', {
    identity: label === 'owner' ? username.toUpperCase() : email.toUpperCase(),
    password: a.password,
  });
  a.cookie = login.response.headers.getSetCookie()[0].split(';')[0];
  // New accounts, including unverified records, can open the workspace immediately.
  assert.equal(reg.data.user.emailVerifiedAt, null);
  await call('/notes', 'GET', undefined, a);
  checks++;
  return a;
}
function connect(a: Account) {
  return new Promise<ReturnType<typeof io>>((resolve, reject) => {
    const s = io(base, {
      extraHeaders: { Cookie: a.cookie, Origin: 'http://localhost:5173' },
      transports: ['websocket'],
    });
    s.once('connect', () => resolve(s));
    s.once('connect_error', reject);
  });
}
function emit(s: ReturnType<typeof io>, event: string, payload: unknown) {
  return new Promise<any>((resolve, reject) =>
    s
      .timeout(5000)
      .emit(event, payload, (error: Error | null, result: unknown) =>
        error ? reject(error) : resolve(result),
      ),
  );
}
const owner = await signup('owner'),
  editor = await signup('editor'),
  reader = await signup('reader'),
  outsider = await signup('outside');
await call(
  '/auth/register',
  'POST',
  {
    email: `dupe-${stamp}@example.com`,
    username: owner.username.toUpperCase(),
    phoneNumber: '+2348012345678',
    password: 'abcde',
  },
  undefined,
  409,
);
await call(
  '/auth/register',
  'POST',
  {
    email: `short-${stamp}@example.com`,
    username: `short_${stamp}`,
    phoneNumber: '+2348012345678',
    password: 'abcd',
  },
  undefined,
  400,
);
const folder = (await call('/folders', 'POST', { name: 'Project' }, owner, 201)).data.folder;
const note = (
  await call(
    '/notes',
    'POST',
    {
      title: 'Launch',
      content: '<p>Friday plan</p><script>alert(1)</script>',
      format: 'html',
      folderId: folder.id,
    },
    owner,
    201,
  )
).data.note;
assert(!note.content.includes('<script'));
checks++;
await call(`/notes/${note.id}`, 'GET', undefined, outsider, 404);
await call(`/notes/${note.id}`, 'PATCH', { expectedVersion: 1, title: 'Stolen' }, outsider, 404);
await call(
  '/notes',
  'POST',
  { title: 'Bad folder', content: '', folderId: folder.id },
  outsider,
  404,
);
assert.equal((await call('/notes?q=friday', 'GET', undefined, owner)).data.notes.length, 1);
checks++;
const updated = (
  await call(`/notes/${note.id}`, 'PATCH', { title: 'Launch revised', expectedVersion: 1 }, owner)
).data.note;
assert.equal(updated.version, 2);
await call(`/notes/${note.id}`, 'PATCH', { title: 'Stale', expectedVersion: 1 }, owner, 409);
await call(`/notes/${note.id}/versions/1/restore`, 'POST', { expectedVersion: 2 }, owner);
await call(`/folders/${folder.id}`, 'DELETE', undefined, owner, 204);
assert.equal((await call(`/notes/${note.id}`, 'GET', undefined, owner)).data.note.folderId, null);
checks++;
async function invite(a: Account, noteAccess: string, chatAccess: string) {
  const i = (
    await call(
      `/notes/${note.id}/invite`,
      'POST',
      { identity: a === reader ? a.email.toUpperCase() : a.username, noteAccess, chatAccess },
      owner,
      201,
    )
  ).data.collaborator;
  const list = await call('/notes?view=shared', 'GET', undefined, a);
  assert(list.data.notes.some((n: { id: string }) => n.id === note.id));
  assert.equal(i.userId, a.id);
  await call(`/notes/${note.id}`, 'GET', undefined, a);
}
await invite(editor, 'suggest', 'post');
await invite(reader, 'read', 'read');
await call(`/notes/${note.id}`, 'GET', undefined, reader);
await call(`/notes/${note.id}`, 'PATCH', { title: 'Direct edit', expectedVersion: 3 }, editor, 403);
await call(
  `/notes/${note.id}/suggestions`,
  'POST',
  { title: 'Forbidden', content: '', format: 'html', baseVersion: 3 },
  reader,
  403,
);
const suggestion = (
  await call(
    `/notes/${note.id}/suggestions`,
    'POST',
    { title: 'Reviewed plan', content: '<p>Approved</p>', format: 'html', baseVersion: 3 },
    editor,
    201,
  )
).data.suggestion;
await call(
  `/notes/${note.id}/suggestions/${suggestion.id}/review`,
  'POST',
  { action: 'approve' },
  reader,
  403,
);
await call(
  `/notes/${note.id}/suggestions/${suggestion.id}/review`,
  'POST',
  { action: 'approve' },
  owner,
);
assert.equal(
  (await call(`/notes/${note.id}`, 'GET', undefined, owner)).data.note.title,
  'Reviewed plan',
);
checks++;
const stale = (
  await call(
    `/notes/${note.id}/suggestions`,
    'POST',
    { title: 'Old proposal', content: '<p>Older</p>', format: 'html', baseVersion: 4 },
    editor,
    201,
  )
).data.suggestion;
await call(`/notes/${note.id}`, 'PATCH', { title: 'Newer original', expectedVersion: 4 }, owner);
await call(
  `/notes/${note.id}/suggestions/${stale.id}/review`,
  'POST',
  { action: 'approve' },
  owner,
  409,
);
await call(`/notes/${note.id}/suggestions/${stale.id}/review`, 'POST', { action: 'reject' }, owner);
const file = new FormData();
file.append('file', new Blob(['attachment-test']), 'example.txt');
const attachment = (await call(`/notes/${note.id}/attachments`, 'POST', file, owner, 201)).data
  .attachment;
const goodDownload = await fetch(base + `/api/attachments/${attachment.id}`, {
  headers: { Cookie: reader.cookie },
});
assert.equal(goodDownload.status, 200);
assert.equal(await goodDownload.text(), 'attachment-test');
checks++;
await call(`/attachments/${attachment.id}`, 'GET', undefined, outsider, 404);
const socketOwner = await connect(owner),
  socketReader = await connect(reader),
  socketOutside = await connect(outsider);
assert((await emit(socketOwner, 'discussion:join', { type: 'note', id: note.id })).ok);
assert((await emit(socketReader, 'discussion:join', { type: 'note', id: note.id })).ok);
assert((await emit(socketOutside, 'discussion:join', { type: 'note', id: note.id })).error);
checks += 3;
assert(
  (await emit(socketReader, 'chat:send', { type: 'note', id: note.id, text: 'Cannot post' })).error,
);
checks++;
let received = 0;
socketReader.on('chat:message', () => received++);
assert(
  (await emit(socketOwner, 'chat:send', { type: 'note', id: note.id, text: 'Hello discussion' }))
    .ok,
);
await new Promise((r) => setTimeout(r, 150));
assert.equal(received, 1);
checks++;
await call(
  `/notes/${note.id}/collaborators/${reader.id}`,
  'PATCH',
  { noteAccess: 'read', chatAccess: 'none' },
  owner,
);
await call(`/discussions/note/${note.id}/messages`, 'GET', undefined, reader, 403);
await call(`/notes/${note.id}`, 'GET', undefined, reader);
await new Promise((r) => setTimeout(r, 400));
await emit(socketOwner, 'chat:send', {
  type: 'note',
  id: note.id,
  text: 'Private after revocation',
});
await new Promise((r) => setTimeout(r, 150));
assert.equal(received, 1);
checks++;
socketOwner.disconnect();
socketReader.disconnect();
socketOutside.disconnect();
const group = (await call('/groups', 'POST', { name: 'Team' }, owner, 201)).data.group;
const gi = (
  await call(`/groups/${group.id}/invite`, 'POST', { identity: outsider.username }, owner, 201)
).data.invitation;
await call(`/invitations/${gi.id}/respond`, 'POST', { action: 'accept' }, outsider);
await call(
  `/notes/${note.id}/groups`,
  'POST',
  { groupId: group.id, noteAccess: 'read', chatAccess: 'post' },
  owner,
);
await call(`/notes/${note.id}`, 'GET', undefined, outsider);
await call(`/groups/${group.id}/members/${outsider.id}`, 'PATCH', { chatAccess: 'read' }, owner);
const groupSocket = await connect(outsider);
assert((await emit(groupSocket, 'discussion:join', { type: 'group', id: group.id })).ok);
assert(
  (await emit(groupSocket, 'chat:send', { type: 'group', id: group.id, text: 'Read only member' }))
    .error,
);
checks += 2;
await call(`/groups/${group.id}/members/${outsider.id}`, 'PATCH', { chatAccess: 'none' }, owner);
await call(`/discussions/group/${group.id}/messages`, 'GET', undefined, outsider, 403);
groupSocket.disconnect();
await call(
  `/notes/${note.id}/collaborators/${outsider.id}`,
  'PATCH',
  { noteAccess: 'read', chatAccess: 'none', revoked: true },
  owner,
);
assert.equal(
  (await call('/groups', 'GET', undefined, outsider)).data.groups.find(
    (g: any) => g.id === group.id,
  ).notes.length,
  0,
);
checks++;
await call(`/notes/${note.id}`, 'GET', undefined, outsider, 404);
await call(`/groups/${group.id}/members/${outsider.id}`, 'DELETE', undefined, owner, 204);
await call(`/notes/${note.id}`, 'GET', undefined, outsider, 404);
await call(`/discussions/group/${group.id}/messages`, 'GET', undefined, outsider, 404);
await call(`/notes/${note.id}`, 'DELETE', undefined, owner, 204);
await call(`/notes/${note.id}`, 'GET', undefined, editor, 404);
assert.equal((await call('/notes?view=trash', 'GET', undefined, owner)).data.notes.length, 1);
checks++;
await call(`/notes/${note.id}/restore`, 'POST', {}, owner);
await call('/preferences', 'PATCH', { themeMode: 'light', accentColor: '#123abc' }, owner);
assert.equal(
  (await call('/preferences', 'GET', undefined, owner)).data.preferences.accentColor,
  '#123abc',
);
checks++;
await call('/preferences', 'PATCH', { accentColor: 'javascript:bad' }, owner, 400);
await call('/auth/account', 'DELETE', { password: 'abcde' }, owner, 409);
await call('/auth/account-deletion-request', 'POST', { password: 'abcde' }, owner);
await call('/auth/account', 'DELETE', { password: 'abcde' }, owner, 409);
await call(`/notes/${note.id}/transfer`, 'POST', { userId: editor.id }, owner);
assert.equal((await call(`/notes/${note.id}`, 'GET', undefined, editor)).data.note.owner, true);
checks++;
await call('/auth/forgot-password', 'POST', { email: editor.email });
const reset = await tokenFor(editor.email, 'reset');
await call('/auth/reset-password', 'POST', { token: reset, password: 'new-password' });
await call('/auth/me', 'GET', undefined, editor, 401);
await call(
  '/auth/reset-password',
  'POST',
  { token: reset, password: 'new-password' },
  undefined,
  400,
);
const logoutSocket = await connect(owner);
assert((await emit(logoutSocket, 'discussion:join', { type: 'group', id: group.id })).ok);
checks++;
await call('/auth/logout', 'POST', {}, owner);
assert(
  (await emit(logoutSocket, 'chat:send', { type: 'group', id: group.id, text: 'After logout' }))
    .error,
);
checks++;
logoutSocket.disconnect();
await call('/auth/logout', 'POST', {}, reader);
await call('/auth/me', 'GET', undefined, reader, 401);
await call('/auth/account-deletion-request', 'POST', { password: 'abcde' }, outsider);
await call('/auth/account', 'DELETE', { password: 'abcde' }, outsider);
await call('/auth/me', 'GET', undefined, outsider, 401);
console.log(
  `PASS: ${checks} real PostgreSQL/API/socket checks, including isolation, optimistic conflicts, invitations, chat revocation, attachments, ownership and recovery.`,
);
