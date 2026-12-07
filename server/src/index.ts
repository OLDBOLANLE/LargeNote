import { createServer } from 'node:http';
import { createApp } from './app.js';
import { attachSockets } from './socket.js';
import { prisma } from './lib/prisma.js';
import { sessionPool } from './lib/session.js';
const server = createServer(createApp());
const io = attachSockets(server);
server.listen(Number(process.env.PORT ?? 3001), '0.0.0.0', () =>
  console.log(`LARGENOTE API listening on port ${process.env.PORT ?? 3001}`),
);
async function stop() {
  io.close();
  server.close();
  await prisma.$disconnect();
  await sessionPool.end();
  process.exit(0);
}
process.on('SIGTERM', () => void stop());
process.on('SIGINT', () => void stop());
