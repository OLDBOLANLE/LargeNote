-- Preserve the original contents of pre-upgrade notes as their initial snapshot.
INSERT INTO "NoteVersion" ("id", "noteId", "authorId", "version", "title", "content", "format", "createdAt")
SELECT gen_random_uuid()::text, n."id", n."userId", n."version", n."title", n."content", n."format", n."updatedAt"
FROM "Note" n WHERE NOT EXISTS (SELECT 1 FROM "NoteVersion" v WHERE v."noteId" = n."id" AND v."version" = n."version");
CREATE UNIQUE INDEX "User_username_case_insensitive" ON "User" (lower("username")) WHERE "username" IS NOT NULL;
