-- CreateEnum
CREATE TYPE "ThemeMode" AS ENUM ('dark', 'light', 'system');

-- CreateTable
CREATE TABLE "UserPreferences" (
    "userId" TEXT NOT NULL,
    "themeMode" "ThemeMode" NOT NULL DEFAULT 'dark',
    "darkBackground" TEXT NOT NULL DEFAULT '#041c16',
    "lightBackground" TEXT NOT NULL DEFAULT '#f1f8f3',
    "accentColor" TEXT NOT NULL DEFAULT '#6ee7b7',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserPreferences_pkey" PRIMARY KEY ("userId")
);

-- AddForeignKey
ALTER TABLE "UserPreferences" ADD CONSTRAINT "UserPreferences_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
