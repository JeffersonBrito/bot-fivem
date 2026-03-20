ALTER TABLE "Ticket"
  ADD COLUMN "voiceChannelId" TEXT;

CREATE UNIQUE INDEX "Ticket_voiceChannelId_key" ON "Ticket"("voiceChannelId");

CREATE TABLE "TicketStaffRole" (
  "id" TEXT NOT NULL,
  "guildId" TEXT NOT NULL,
  "roleId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "TicketStaffRole_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "TicketStaffRole_guildId_roleId_key" ON "TicketStaffRole"("guildId", "roleId");
CREATE INDEX "TicketStaffRole_guildId_idx" ON "TicketStaffRole"("guildId");

ALTER TABLE "TicketStaffRole"
  ADD CONSTRAINT "TicketStaffRole_guildId_fkey"
  FOREIGN KEY ("guildId") REFERENCES "GuildSettings"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "TicketStaffRole" ("id", "guildId", "roleId", "createdAt")
SELECT md5(random()::text || clock_timestamp()::text), "id", "ticketStaffRoleId", CURRENT_TIMESTAMP
FROM "GuildSettings"
WHERE "ticketStaffRoleId" IS NOT NULL
ON CONFLICT ("guildId", "roleId") DO NOTHING;
