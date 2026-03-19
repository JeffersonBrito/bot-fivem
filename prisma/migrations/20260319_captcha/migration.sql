-- AlterTable: add captcha fields to GuildSettings
ALTER TABLE "GuildSettings" ADD COLUMN "captchaEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "GuildSettings" ADD COLUMN "captchaText" TEXT;

-- AlterEnum: add MEMBER_KICK to LogType
ALTER TYPE "LogType" ADD VALUE 'MEMBER_KICK';
