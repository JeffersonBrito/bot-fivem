import { startBot } from './core/discord.js';
import { prisma } from './db/prisma.js';
import './config/env.js';

startBot().catch(async (error) => {
  console.error('Falha ao iniciar bot', error);
  await prisma.$disconnect();
  process.exit(1);
});

process.on('SIGINT', async () => {
  await prisma.$disconnect();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  await prisma.$disconnect();
  process.exit(0);
});
