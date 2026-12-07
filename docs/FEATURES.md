# Feature implementation and verification

## Implemented in source

- Accounts: email, unique case-insensitive username, phone, five-character password minimum, Argon2id, persistent sessions, logout.
- Registration followed by username-or-email login without email verification. Password recovery uses one-time hashed expiring tokens and invalidates existing sessions. No SMS verification.
- Private notes, folders, all/unfiled/shared/trash views, title/content search, moving, renaming, autosave/retry, unsaved-change warning.
- Rich text with Tiptap, sanitized on the server. Plain-text records survive upgrade.
- Cached offline notes and local drafts; reconnection saves and explicit optimistic-conflict resolution. Production service-worker shell caching.
- Authenticated 10 MB attachments; trash recovery; TXT/Markdown/HTML/PDF/DOCX/JSON exports.
- Note version snapshots and restoring old versions as new versions.
- Notes shared directly by registered username/email appear automatically in Shared Notes; no email or acceptance step. Group invitations use the in-app inbox with acceptance/decline, admin membership management, ownership transfer, and group sharing.
- Both group chat and per-note discussion; persisted history, online presence, typing indicators, per-event permissions and current-session validation.
- Independent note-read/suggest and chat-none/read/post permissions; explicit revocation overrides group-derived note access.
- Suggestions do not alter originals; owners compare, approve/reject; stale merges fail without data loss; audit records preserve attribution.
- Note/group ownership handover; deletion requests notify collaborators; deletion blocked until shared ownership is resolved.
- Shared themes, account preferences, custom dark/light backgrounds, accent colors, reset.
- Preserved homepage identity, separate Features/About/FAQ/Privacy/Terms/Contact routes, fuller footer.

## Verified here

See TESTING.md for command results and boundaries. Type checking and production builds validate both packages. Automated tests use a real isolated PostgreSQL server and real HTTP/Socket.IO clients, not mocked persistence.

## Important boundaries

- External email delivery requires your SMTP credentials. Local tests use the private development outbox.
- No deployment has been made. Production email, reverse proxy, persistent storage and actual devices require deployment checks.
- Browser end-to-end/visual QA was unavailable in the current managed environment. The manual acceptance checklist must be run on your Windows setup before treating this as release-ready.
- Offline editing covers previously cached notes, not all server operations. Browser storage may be cleared or reach quota. Keep exports of important work.
- Suggested changes are whole-document snapshots with side-by-side comparison, not a CRDT or simultaneous direct editing. Rebase conflicts require the owner/collaborator to compare manually.
- Word exports contain textual paragraphs, not all rich-text styling. PDF standard-font coverage has limits. JSON exports cover one note, not a full account backup.
