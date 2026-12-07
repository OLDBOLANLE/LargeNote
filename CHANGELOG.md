# Username login and direct note sharing

- Login accepts username or email without verification.
- Sharing a note adds it directly to the registered recipient workspace and records the owner action. No mail delivery or acceptance link.
- Group invitations remain in-app with Accept/Decline; SMTP is not used.
- Shared views refresh on focus and periodically when open. No schema changes.

# Authentication update — 7 December 2026

- Removed mandatory email verification from registration, workspace access, sockets, and ownership transfer. Existing unverified accounts can sign in.
- Password recovery and authenticated access remain enabled. No schema changes or database reset required.

# LARGENOTE source upgrade

- Reconciled the uploaded earlier source snapshot into one pnpm workspace with reproducible dependencies and root commands.
- Preserved existing migration history and added collaboration tables, preference adoption, group discussion permissions and initial note-history snapshots.
- Added email verification, recovery, session invalidation, deletion handover notices and case-insensitive username uniqueness.
- Added review-based sharing, group membership, independent chat permissions, Socket.IO discussions and per-event authorization.
- Added rich-text editing, offline draft caching and a production service worker, optimistic conflicts, versions, trash, attachments and exports.
- Replaced the authentication/workspace wiring with coordinated components and shared account appearance settings.
- Preserved the dark-green homepage identity and demonstrations while adding separate public pages and a fuller footer.
- Added tests, deployment examples, migration guidance, a cleanup command and a Windows/Git Bash start guide.

Verification: frontend/backend type checking, production builds, 3 unit tests, 108 real PostgreSQL/API/socket checks, and two migration paths passed. Browser visual/end-to-end checks and external SMTP delivery were not available in this session and must be verified before release.
