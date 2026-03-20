-- AlterTable
ALTER TABLE "GuildSettings"
  ADD COLUMN "ticketPanelTitle" TEXT NOT NULL DEFAULT 'Sistema de Ticket',
  ADD COLUMN "ticketPanelDescription" TEXT NOT NULL DEFAULT 'Nao abra um atendimento sem motivo relevante.',
  ADD COLUMN "ticketPanelAlertText" TEXT NOT NULL DEFAULT 'Abrir por abrir pode gerar punicoes.',
  ADD COLUMN "ticketPanelButtonLabel" TEXT NOT NULL DEFAULT 'Iniciar Atendimento',
  ADD COLUMN "ticketPanelBannerUrl" TEXT,
  ADD COLUMN "ticketStaffRoleId" TEXT;
