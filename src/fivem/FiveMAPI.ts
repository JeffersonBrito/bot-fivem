// src/fivem/FiveMAPI.ts
import type { ServerInfo } from './types.js';

const CFX_API = 'https://servers-frontend.fivem.net/api/servers/single';

export async function getServerInfo(cfxCode: string): Promise<ServerInfo | null> {
  try {
    const res = await fetch(`${CFX_API}/${cfxCode}`);
    if (!res.ok) return null;
    const body = await res.json() as any;
    const sv = body?.Data;
    if (!sv) return null;
    return {
      name: String(sv.hostname ?? 'Desconhecido'),
      playersOnline: Number(sv.clients ?? 0),
      maxPlayers: Number(sv.svMaxclients ?? 32),
      mapName: String(sv.mapname ?? 'Desconhecido'),
      online: true,
    };
  } catch {
    return null;
  }
}
