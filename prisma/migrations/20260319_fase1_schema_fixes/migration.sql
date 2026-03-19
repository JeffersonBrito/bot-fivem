-- AlterTable: make fivemDbPort non-nullable (already has default 3306)
ALTER TABLE "GuildSettings" ALTER COLUMN "fivemDbPort" SET NOT NULL;

-- AlterTable: make categoryId nullable on Ticket
ALTER TABLE "Ticket" ALTER COLUMN "categoryId" DROP NOT NULL;

-- CreateIndex: unique channelId on Ticket
CREATE UNIQUE INDEX "Ticket_channelId_key" ON "Ticket"("channelId");

-- CreateIndex: composite index on Ticket(status, lastActivity) for inactivity cron
CREATE INDEX "Ticket_status_lastActivity_idx" ON "Ticket"("status", "lastActivity");

-- CreateIndex: index on Suggestion(messageId) for reaction handler
CREATE INDEX "Suggestion_messageId_idx" ON "Suggestion"("messageId");

-- CreateIndex: composite index on BoostLog(guildId, userId)
CREATE INDEX "BoostLog_guildId_userId_idx" ON "BoostLog"("guildId", "userId");

-- AddForeignKey: update Ticket->TicketCategory relation with onDelete SetNull
ALTER TABLE "Ticket" DROP CONSTRAINT IF EXISTS "Ticket_categoryId_fkey";
ALTER TABLE "Ticket" ADD CONSTRAINT "Ticket_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "TicketCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;
