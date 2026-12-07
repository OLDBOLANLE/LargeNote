import 'dotenv/config';
import { readdir, stat, unlink } from 'node:fs/promises';
import path from 'node:path';
import { prisma } from './lib/prisma.js';
const root = path.resolve(process.env.UPLOAD_DIR ?? 'uploads');
const known = new Set(
  (await prisma.attachment.findMany({ select: { storageKey: true } })).map((f) => f.storageKey),
);
const apply = process.argv.includes('--apply');
let count = 0;
for (const name of await readdir(root).catch(() => [])) {
  if (!/^[a-f0-9-]{36}$/i.test(name) || known.has(name)) continue;
  const file = path.join(root, name);
  const info = await stat(file);
  if (!info.isFile() || Date.now() - info.mtimeMs < 24 * 60 * 60_000) continue;
  count++;
  console.log(`${apply ? 'Remove' : 'Would remove'} orphan upload ${name}`);
  if (apply) await unlink(file);
}
console.log(`${count} orphan files ${apply ? 'removed' : 'found (dry run)'}.`);
await prisma.authToken.deleteMany({ where: { expiresAt: { lt: new Date() } } });
await prisma.$disconnect();
