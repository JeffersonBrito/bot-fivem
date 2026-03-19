// src/index.ts
import './config/env.js';
import { client } from './core/client.js';
import { prisma } from './db/prisma.js';
import { startBot } from './core/boot.js';

startBot(client).catch(async (error) => {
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
