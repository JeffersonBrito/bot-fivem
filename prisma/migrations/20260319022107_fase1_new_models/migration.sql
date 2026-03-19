-- CreateEnum
CREATE TYPE "TicketStatus" AS ENUM ('OPEN', 'AWAITING_USER', 'CLOSED');

-- CreateEnum
CREATE TYPE "SuggestionStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "BoostAction" AS ENUM ('START', 'END');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "LogType" ADD VALUE 'TICKET_OPENED';
ALTER TYPE "LogType" ADD VALUE 'TICKET_CLOSED';
ALTER TYPE "LogType" ADD VALUE 'SUGGESTION_CREATED';
ALTER TYPE "LogType" ADD VALUE 'SUGGESTION_APPROVED';
ALTER TYPE "LogType" ADD VALUE 'SUGGESTION_REJECTED';
ALTER TYPE "LogType" ADD VALUE 'RELEASE_DONE';
ALTER TYPE "LogType" ADD VALUE 'SUSPECT_ADDED';
ALTER TYPE "LogType" ADD VALUE 'SUSPECT_REMOVED';
ALTER TYPE "LogType" ADD VALUE 'BADGE_ROLE_ADDED';
ALTER TYPE "LogType" ADD VALUE 'BADGE_ROLE_REMOVED';
ALTER TYPE "LogType" ADD VALUE 'BOOST_STARTED';
ALTER TYPE "LogType" ADD VALUE 'BOOST_ENDED';
ALTER TYPE "LogType" ADD VALUE 'BOT_PROFILE_CHANGED';

-- AlterTable
ALTER TABLE "GuildSettings" ADD COLUMN     "fivemCfxCode" TEXT,
ADD COLUMN     "fivemDbHost" TEXT,
ADD COLUMN     "fivemDbName" TEXT,
ADD COLUMN     "fivemDbPassEnc" TEXT,
ADD COLUMN     "fivemDbPort" INTEGER DEFAULT 3306,
ADD COLUMN     "fivemDbStructure" TEXT,
ADD COLUMN     "fivemDbUser" TEXT,
ADD COLUMN     "suggestionMinVotes" INTEGER NOT NULL DEFAULT 5,
ADD COLUMN     "ticketInactivityHours" INTEGER NOT NULL DEFAULT 24;

-- CreateTable
CREATE TABLE "TicketCategory" (
    "id" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "emoji" TEXT,
    "order" INTEGER NOT NULL,

    CONSTRAINT "TicketCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Ticket" (
    "id" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "channelId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "status" "TicketStatus" NOT NULL DEFAULT 'OPEN',
    "lastActivity" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closedAt" TIMESTAMP(3),
    "closedById" TEXT,

    CONSTRAINT "Ticket_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Suggestion" (
    "id" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "messageId" TEXT,
    "upvotes" INTEGER NOT NULL DEFAULT 0,
    "downvotes" INTEGER NOT NULL DEFAULT 0,
    "status" "SuggestionStatus" NOT NULL DEFAULT 'PENDING',
    "reviewedById" TEXT,
    "reviewNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Suggestion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReleaseEntry" (
    "id" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "discordTag" TEXT NOT NULL,
    "hexId" TEXT NOT NULL,
    "releasedById" TEXT NOT NULL,
    "releasedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReleaseEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BoostLog" (
    "id" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "action" "BoostAction" NOT NULL,
    "boostedSince" TIMESTAMP(3),
    "detectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BoostLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TicketCategory_guildId_order_key" ON "TicketCategory"("guildId", "order");

-- CreateIndex
CREATE INDEX "Ticket_guildId_status_idx" ON "Ticket"("guildId", "status");

-- CreateIndex
CREATE INDEX "Suggestion_guildId_status_idx" ON "Suggestion"("guildId", "status");

-- CreateIndex
CREATE INDEX "ReleaseEntry_guildId_userId_idx" ON "ReleaseEntry"("guildId", "userId");

-- AddForeignKey
ALTER TABLE "TicketCategory" ADD CONSTRAINT "TicketCategory_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "GuildSettings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ticket" ADD CONSTRAINT "Ticket_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "GuildSettings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ticket" ADD CONSTRAINT "Ticket_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "TicketCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Suggestion" ADD CONSTRAINT "Suggestion_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "GuildSettings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReleaseEntry" ADD CONSTRAINT "ReleaseEntry_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "GuildSettings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BoostLog" ADD CONSTRAINT "BoostLog_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "GuildSettings"("id") ON DELETE CASCADE ON UPDATE CASCADE;
