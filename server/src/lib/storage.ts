import path from 'node:path';
import { unlink } from 'node:fs/promises';
export async function removeFiles(keys: string[]) {
  const directory = path.resolve(process.env.UPLOAD_DIR ?? 'uploads');
  for (const key of keys) await unlink(path.join(directory, key)).catch(() => {});
}
