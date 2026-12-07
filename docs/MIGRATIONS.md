# Database upgrade — preserve your work

The first four migrations are the ones included in your uploaded ZIP. New migrations add collaboration, preferences, recovery tokens and history. They do not reset or drop your User/Folder/Note records.

1. Back up your database using pgAdmin or pg_dump.
2. Compare your actual `prisma/migrations` folders with this project's. If you created extra migrations after making the ZIP, **keep those original migration folders** too. Do not discard applied migration history.
3. Run `pnpm --filter server exec prisma migrate status` before deployment.
4. Run `pnpm db:deploy` for normal installation. `migrate deploy` does not require a shadow database.
5. Run `pnpm db:generate` and typecheck.

If your existing database already has UserPreferences from a later tutorial step not present in the ZIP, the completion migration adopts that table and converts its themeMode column to TEXT. This covers the earlier tutorial's ThemeMode enum without deleting preference rows. Preserve any additional original migration folders that created it. If your table has different columns or constraints beyond that tutorial, inspect before upgrading; do not mark the whole completion migration applied because it also creates the collaboration tables.

The upgrade preserves existing plain-text notes with `format = plain` and inserts an initial version-history snapshot. On editing, the client converts plain text to escaped HTML and saves it as rich text. Old active login sessions need fresh login, and old accounts must verify email.

If migrations report an unexpected existing table, duplicate username, or drift, stop and inspect. Never use `prisma migrate reset` against your existing account database.
