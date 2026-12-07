# LARGENOTE

A PostgreSQL / Express / React / Node.js application with TypeScript, Tailwind, rich-text notes, review-based collaboration, groups and real-time discussions.

## Start here — Windows 10 and Git Bash

1. Extract this project into a **new folder**. Keep your original project and PostgreSQL backup until verification is complete. Do not copy node_modules or generated client files from the old project.
2. Use Node.js **24 LTS** and pnpm. Run these commands from the folder containing this README:

```bash
pnpm install
cp server/.env.example server/.env
node scripts/preflight.mjs
```

3. Edit `server/.env` locally. Set your existing database connection (the tutorial used port **1126**), and generate a real session secret:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Paste the generated text into SESSION_SECRET. Do not share `.env`. URL-encode special password characters in DATABASE_URL.

4. Back up the existing database in pgAdmin. Read `docs/MIGRATIONS.md` if you have changes or migrations that were not in the uploaded ZIP.

```bash
pnpm db:generate
pnpm db:deploy
pnpm typecheck
pnpm build
pnpm dev
```

Frontend: http://localhost:5173 · Backend: http://localhost:3001/api/health.
The single `pnpm dev` command starts both applications. Stop with Ctrl+C.

## Registration and password recovery

Create an account, then sign in to open the workspace. Email verification is not required, including for existing accounts.

For local development without SMTP, emails are **not sent externally**. Open the newest JSON file inside `server/.local-mail/` and open the link in its `text` field. Password recovery uses this outbox when SMTP is not configured.

For real delivery, configure SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD and MAIL_FROM. Production requires a working SMTP service; do not claim email delivery until you test it. Tokens are single-use, stored hashed, and expire. Password resets invalidate earlier HTTP and socket sessions.

Phone number is required at signup. **SMS verification is not implemented or required**, as requested. Usernames are normalized to lowercase and uniquely indexed, including a case-insensitive database index. Password minimum is five characters as requested.

## Main workflows

- Create personal notes, folders, or unfiled notes. Search titles/content; move and rename notes and folders.
- Use the rich-text toolbar for bold, italic, headings, lists, quotations and code. Autosave has a manual retry and protects unsaved drafts.
- Trash notes, restore them, or permanently delete them after confirmation. Deleting a folder preserves its notes.
- Sign in with your username or email and password; email verification is not required.
- Open a note's Sharing tab and enter a registered email/username. The note appears automatically in their Shared Notes with the chosen permissions. No invitation email or acceptance is required. Group invitations appear under Invitations with Accept/Decline; no email is sent.
- `read` note access is read-only. `suggest` access allows a proposed replacement; it does not directly edit the original. Owners approve or reject suggestions. Stale proposals cannot merge over newer versions.
- Share a note with a group you administer. Explicit individual permissions override group grants. An explicit revoked collaborator cannot regain access through a group.
- Note chat permissions are `none`, `read`, or `post`, separate from note permissions. Group chat also supports those permissions per member. Owners always administer their own space.
- Group chat and note discussions show message history, timestamps, typing indicators, and current online participants. Older history can be loaded.
- Inspect note versions and restore a snapshot as a **new** version. Activity records show contribution and ownership events.
- Upload/download authenticated attachments up to 10 MB. Allowed extensions: PDF, TXT, MD, PNG/JPEG/WebP/GIF, ZIP, DOCX, XLSX and CSV. Files are delivered as downloads, never publicly served inline.
- Export TXT, Markdown, HTML, PDF, Word DOCX, and JSON. HTML/Markdown preserve supported formatting; Word currently exports title and paragraph text. PDF's standard fonts are best suited to Latin text; additional scripts require an embedded font.
- Appearance settings synchronize to your account after login. Dark green defaults, light/dark/system modes, dark/light backgrounds and accent color are supported.
- Before account deletion, request deletion from Account. This prepares handover notices for collaborators. Transfer or explicitly delete all owned shared notes and groups, then confirm with your password. The server refuses deletion while ownership responsibilities remain.

## Offline editing

Offline application loading requires the **production build**, a secure context (HTTPS or localhost), and at least one successful online visit so the service worker can cache the shell.

For a local production-build test without HTTPS:

- Build with `pnpm build`.
- In `server/.env`, use `NODE_ENV=development`, `SERVE_CLIENT=true`, and `APP_URL=http://localhost:3001`.
- Run `pnpm --filter server start`, then use http://localhost:3001.

Open a personal note online first. Its content and your all-notes list are cached per account. Go offline and edit the cached note. Local drafts survive refresh; while the editor is open, reconnecting resumes saving. If the server changed, compare both versions and explicitly choose how to resolve the conflict. Offline drafts are not uploaded by a background worker after the app is closed.

New-note creation, attachments, invitations and chat require connectivity. Caches cannot be revoked remotely after someone has downloaded content. Local drafts are browser storage, not end-to-end encrypted; use a trusted device. Clear site data on a shared computer.

## Verification

```bash
pnpm typecheck
pnpm test
pnpm build
```

`pnpm test:integration` runs real API and socket tests against a running **disposable** test database/server. It creates test users, notes, groups and files. Never point it at your personal or production database. See `docs/TESTING.md`.

## Deployment

See `docs/DEPLOYMENT.md`. The application has not been deployed by this ZIP. SMTP, persistent uploads, PostgreSQL, HTTPS and operational/legal configuration belong to your deployment. Multi-instance Socket.IO requires a shared adapter and sticky-session design; this source targets one Node.js instance.

See `docs/FEATURES.md` for the implementation and verification checklist.
