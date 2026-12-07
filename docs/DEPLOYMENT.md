# Deployment

## Single Node.js instance

- Provide PostgreSQL and an application role that owns its tables.
- Install Node 24 LTS and pnpm. Set up the backend environment privately.
- Run `pnpm install`, `pnpm db:generate`, `pnpm db:deploy`, `pnpm build`.
- Set NODE_ENV=production, APP_URL=https://your-domain, SESSION_SECRET to a strong random value, and real SMTP settings.
- Mount persistent storage for UPLOAD_DIR. Back up that directory together with PostgreSQL.
- Start `pnpm --filter server start`. Express serves client/dist and SPA routes as well as /api and /socket.io.
- Terminate HTTPS at your reverse proxy. If using exactly one trusted proxy, set TRUST_PROXY=1. Forward WebSocket upgrade headers.
- Keep APP_URL equal to the actual browser origin. It controls mutation-origin and Socket.IO checks. Do not add wildcard CORS.
- Keep the session cookie secure in production. Never serve production login over plain HTTP.
- Configure your real support address and legally reviewed privacy/terms details before public release. The provided information pages identify deployment responsibilities rather than inventing a legal entity.

## Operations

Sessions, notes and messages live in PostgreSQL. Files live outside the public directory. Local development mail contains verification/reset links and must never be publicly hosted.

The implementation has a 10 MB/file upload limit but no per-user storage quota or malware scanning service. Deploy those operational controls if opening registration to untrusted public traffic. Attachments are forced downloads with nosniff, and dangerous active extensions are rejected.

The server uses HTTP rate limits, cookie-based sessions, origin checking, password hashing, HTML sanitization and resource ownership checks. This is not a substitute for a production security review.

Expired tokens and session rows can be cleaned periodically. Deleted note files are removed during permanent deletion; run the included orphan-file cleanup after a database rollback or failed upload recovery.

## Orphan upload cleanup

From server: `pnpm cleanup` lists old unreferenced uploads. `pnpm cleanup -- --apply` removes listed files older than 24 hours. Expired auth tokens are removed in either mode. Back up first and run when no uploads are in progress.
