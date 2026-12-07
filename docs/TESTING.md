# Tests and acceptance

## Automated commands

- `pnpm typecheck`: backend and frontend TypeScript.
- `pnpm test`: sanitization, revision checks, signup normalization/minimum length.
- `pnpm build`: generated Prisma client, compiled backend, Vite production frontend, service worker generation.
- `pnpm test:integration`: requires a running isolated test server and database. Reads only development outbox messages for test accounts and creates temporary test data.

The integration run covers real persistence, private-data isolation, folder ownership, case-insensitive signup, email-token reuse rejection, optimistic conflicts, history restoration, invitations, suggestion approval/rejection, attachments, chat/group authorization and revocation, recovery, preferences and ownership/deletion rules.

## Reproduce integration tests

Use a separate PostgreSQL database. Configure its URL and a test SESSION_SECRET in a dedicated server environment; do not use your real database. Leave SMTP unset so development mail is written to server/.local-mail. Run migrations, start the API with APP_URL=http://localhost:5173 on port 3001, then run `pnpm test:integration` from the root. Set TEST_URL if using another port. Rate-limits can require waiting between many repeated runs from the same IP.

For convenience the dev dependencies include embedded-postgres; `pnpm --filter server exec tsx tests/start-db.ts` can start a disposable PostgreSQL server. The script prints its test URL. It is not a production database server.

## Manual browser checklist — still required

1. Register, follow the local outbox verification link, log in, refresh, log out.
2. Create/rename/delete folders; verify their notes become unfiled.
3. Create rich-text notes, pause for autosave, reopen and search their content.
4. Open the same note in two tabs. Save in one, then edit the other: confirm a conflict preserves its draft.
5. Move to Trash, restore, inspect history, restore a snapshot, permanently delete a disposable note.
6. Download every export type and open it in the intended application. Upload and download an allowed attachment.
7. Use separate browser profiles for two accounts. Invite, accept, submit a suggestion, review/merge, reject a stale proposal.
8. Test note chat read/post/none and group chat read/post/none. Revoke while the other account remains connected: no new messages should arrive.
9. Check typing/online indicators, reconnect chat, and load older history.
10. Transfer note/group ownership. Request account deletion and confirm it is blocked until handover is resolved.
11. Change colors and themes, reload, log out, and log in as another account. Check that account preferences do not bleed between accounts.
12. On the built app at localhost/HTTPS, cache a note, go offline, refresh and edit. Reconnect, save, then repeat after a server-side edit to exercise conflict review.
13. Check separate public routes, footer links, keyboard controls and mobile layout at 375px and 768px.

## Results from this implementation session

- Backend and frontend TypeScript: passed.
- Production frontend and backend build: passed.
- Unit tests: 3 passed.
- Real PostgreSQL / HTTP / Socket.IO integration: 108 checks passed.
- Migration execution: fresh database and adoption of an existing enum-based preferences table both passed.
- Browser visual/end-to-end tests: not run because managed browser tools were unavailable.
- Real SMTP delivery and hosted deployment: not run; credentials/hosting were not provided.
