// scripts/migrate-keys.ts
// Executa: npx tsx scripts/migrate-keys.ts
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

const CHANNEL_MAP: Record<string, string> = {
  'CHANNEL_LOGS_GENERAL':    'log-geral',
  'CHANNEL_WHITELIST_REVIEW': 'log-whitelist-review',
  'CHANNEL_RELEASE':          'log-liberacao',
  'CHANNEL_SERVER_INFO':      'canal-sugestoes',
  'CHANNEL_SUGGESTIONS':      'canal-sugestoes',
};

const ROLE_MAP: Record<string, string> = {
  'ROLE_VISITOR':      'role-visitante',
  'ROLE_APPROVED_AUTO': 'role-aprovado-auto',
  'ROLE_STAFF_REVIEW': 'role-staff',
  'ROLE_BAN':          'role-suspeito',
};

async function main() {
  for (const [oldKey, newKey] of Object.entries(CHANNEL_MAP)) {
    const updated = await prisma.channelConfig.updateMany({
      where: { key: oldKey },
      data: { key: newKey },
    });
    if (updated.count > 0) console.log(`ChannelConfig: ${oldKey} → ${newKey} (${updated.count} rows)`);
  }

  for (const [oldKey, newKey] of Object.entries(ROLE_MAP)) {
    const updated = await prisma.roleConfig.updateMany({
      where: { key: oldKey },
      data: { key: newKey },
    });
    if (updated.count > 0) console.log(`RoleConfig: ${oldKey} → ${newKey} (${updated.count} rows)`);
  }

  console.log('Migration complete.');
  await prisma.$disconnect();
}

main().catch(async (e) => { console.error(e); await prisma.$disconnect(); process.exit(1); });
