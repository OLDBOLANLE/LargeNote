import 'dotenv/config';
import session from 'express-session';
import connectPgSimple from 'connect-pg-simple';
import { Pool } from 'pg';
if (!process.env.DATABASE_URL || !process.env.SESSION_SECRET)
  throw new Error('DATABASE_URL and SESSION_SECRET are required');
export const sessionPool = new Pool({ connectionString: process.env.DATABASE_URL });
const PgStore = connectPgSimple(session);
export const sessionMiddleware = session({
  store: new PgStore({ pool: sessionPool, tableName: 'sessions', createTableIfMissing: false }),
  name: 'notepad.sid',
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60_000,
  },
});
