-- CreateEnum
CREATE TYPE "WhitelistMode" AS ENUM ('AUTO', 'STAFF', 'RELEASE_ONLY');

-- CreateEnum
CREATE TYPE "LogType" AS ENUM ('CONFIG_CHANGE', 'WHITELIST_SUBMITTED', 'WHITELIST_APPROVED', 'WHITELIST_REJECTED', 'MEMBER_AUTOROLE', 'RELEASE_EVENT', 'SYSTEM_EVENT');

-- CreateEnum
CREATE TYPE "SubmissionStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateTable
CREATE TABLE "GuildSettings" (
    "id" TEXT NOT NULL,
    "guildName" TEXT NOT NULL,
    "whitelistMode" "WhitelistMode" NOT NULL DEFAULT 'AUTO',
    "whitelistPassPercent" INTEGER NOT NULL DEFAULT 70,
    "whitelistEnabled" BOOLEAN NOT NULL DEFAULT true,
    "autoroleEnabled" BOOLEAN NOT NULL DEFAULT true,
    "removeWlOnLeaveEnabled" BOOLEAN NOT NULL DEFAULT true,
    "suspiciousMode" TEXT NOT NULL DEFAULT 'ROLE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GuildSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChannelConfig" (
    "id" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "channelId" TEXT NOT NULL,

    CONSTRAINT "ChannelConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RoleConfig" (
    "id" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "roleId" TEXT NOT NULL,

    CONSTRAINT "RoleConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WhitelistAutoQuestion" (
    "id" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "prompt" TEXT NOT NULL,
    "optionA" TEXT NOT NULL,
    "optionB" TEXT NOT NULL,
    "optionC" TEXT NOT NULL,
    "optionD" TEXT NOT NULL,
    "correct" TEXT NOT NULL,

    CONSTRAINT "WhitelistAutoQuestion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WhitelistTextQuestion" (
    "id" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "prompt" TEXT NOT NULL,

    CONSTRAINT "WhitelistTextQuestion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WhitelistSubmission" (
    "id" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "mode" "WhitelistMode" NOT NULL,
    "scorePercent" INTEGER,
    "status" "SubmissionStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMP(3),
    "reviewedById" TEXT,

    CONSTRAINT "WhitelistSubmission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WhitelistAnswer" (
    "id" TEXT NOT NULL,
    "submissionId" TEXT NOT NULL,
    "question" TEXT NOT NULL,
    "answer" TEXT NOT NULL,
    "isCorrect" BOOLEAN,

    CONSTRAINT "WhitelistAnswer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "actorId" TEXT,
    "type" "LogType" NOT NULL,
    "description" TEXT NOT NULL,
    "payload" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ChannelConfig_guildId_key_key" ON "ChannelConfig"("guildId", "key");

-- CreateIndex
CREATE UNIQUE INDEX "RoleConfig_guildId_key_key" ON "RoleConfig"("guildId", "key");

-- CreateIndex
CREATE UNIQUE INDEX "WhitelistAutoQuestion_guildId_order_key" ON "WhitelistAutoQuestion"("guildId", "order");

-- CreateIndex
CREATE UNIQUE INDEX "WhitelistTextQuestion_guildId_order_key" ON "WhitelistTextQuestion"("guildId", "order");

-- CreateIndex
CREATE INDEX "WhitelistSubmission_guildId_userId_status_idx" ON "WhitelistSubmission"("guildId", "userId", "status");

-- CreateIndex
CREATE INDEX "AuditLog_guildId_createdAt_idx" ON "AuditLog"("guildId", "createdAt");

-- AddForeignKey
ALTER TABLE "ChannelConfig" ADD CONSTRAINT "ChannelConfig_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "GuildSettings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoleConfig" ADD CONSTRAINT "RoleConfig_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "GuildSettings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WhitelistAutoQuestion" ADD CONSTRAINT "WhitelistAutoQuestion_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "GuildSettings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WhitelistTextQuestion" ADD CONSTRAINT "WhitelistTextQuestion_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "GuildSettings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WhitelistSubmission" ADD CONSTRAINT "WhitelistSubmission_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "GuildSettings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WhitelistAnswer" ADD CONSTRAINT "WhitelistAnswer_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "WhitelistSubmission"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "GuildSettings"("id") ON DELETE CASCADE ON UPDATE CASCADE;
