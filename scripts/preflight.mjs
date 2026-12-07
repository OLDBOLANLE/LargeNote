import { existsSync, readFileSync } from 'node:fs';
const major = Number(process.versions.node.split('.')[0]);
if (major < 22) {
  console.error('Use Node.js 24 LTS (22.12 or newer is required).');
  process.exitCode = 1;
}
console.log('Node:', process.versions.node);
console.log(
  'Backend environment:',
  existsSync('server/.env')
    ? 'present (values hidden)'
    : 'missing — copy server/.env.example to server/.env',
);
console.log(
  'Prisma configuration: server/prisma.config.ts (standard name; prisma7.config.ts was replaced)',
);
console.log(
  'Database migrations: additive; never use migrate reset on your existing database. Back up first.',
);
if (existsSync('server/.env')) {
  const s = readFileSync('server/.env', 'utf8');
  if (s.includes('REPLACE_WITH_') || s.includes('YOUR_URL_ENCODED_PASSWORD'))
    console.log('Replace the placeholder database credentials and session secret before starting.');
}
