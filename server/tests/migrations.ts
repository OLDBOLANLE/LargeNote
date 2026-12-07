import { Pool } from 'pg';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
const admin = new Pool({
  connectionString:
    process.env.MIGRATION_TEST_ADMIN_URL ??
    'postgresql://postgres:largenote-test-only@localhost:55432/postgres',
});
const root = path.resolve('prisma/migrations');
const folders = (await readdir(root)).filter((n) => /^\d/.test(n)).sort();
for (const adoption of [false, true]) {
  const name = `largenote_migration_${Date.now()}_${adoption ? 'adopt' : 'fresh'}`;
  await admin.query(`CREATE DATABASE "${name}"`);
  const pool = new Pool({
    connectionString: `postgresql://postgres:largenote-test-only@localhost:55432/${name}`,
  });
  for (const folder of folders) {
    if (adoption && folder === '20261126000000_complete_largenote')
      await pool.query(
        `CREATE TYPE "ThemeMode" AS ENUM ('dark','light','system'); CREATE TABLE "UserPreferences" ("userId" TEXT PRIMARY KEY,"themeMode" "ThemeMode" NOT NULL DEFAULT 'dark',"darkBackground" TEXT NOT NULL DEFAULT '#041c16',"lightBackground" TEXT NOT NULL DEFAULT '#f1f8f3',"accentColor" TEXT NOT NULL DEFAULT '#6ee7b7',"updatedAt" TIMESTAMP(3) NOT NULL);`,
      );
    await pool.query(await readFile(path.join(root, folder, 'migration.sql'), 'utf8'));
  }
  const result = await pool.query(
    `SELECT data_type FROM information_schema.columns WHERE table_name='UserPreferences' AND column_name='themeMode'`,
  );
  if (result.rows[0]?.data_type !== 'text') throw new Error('Preferences adoption failed');
  await pool.end();
  await admin.query(`DROP DATABASE "${name}"`);
  console.log(
    `PASS: ${adoption ? 'existing enum preferences adoption' : 'fresh database'} migration path`,
  );
}
await admin.end();
