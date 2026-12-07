import EmbeddedPostgres from 'embedded-postgres';
import path from 'node:path';
import os from 'node:os';
const port = Number(process.env.TEST_DATABASE_PORT ?? 55432);
const db = new EmbeddedPostgres({
  databaseDir:
    process.env.TEST_DATABASE_DIR ?? path.join(os.tmpdir(), `largenote-test-${Date.now()}`),
  user: 'postgres',
  password: 'largenote-test-only',
  port,
  persistent: false,
});
await db.initialise();
await db.start();
await db.createDatabase('largenote');
console.log(
  `Disposable test URL: postgresql://postgres:largenote-test-only@localhost:${port}/largenote`,
);
async function stop() {
  await db.stop();
  process.exit(0);
}
process.on('SIGTERM', () => void stop());
process.on('SIGINT', () => void stop());
await new Promise(() => {});
