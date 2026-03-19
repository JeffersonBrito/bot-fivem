// tests/fivem/FiveMAPI.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockFetch = vi.fn();
vi.stubGlobal('fetch', mockFetch);

function makeCfxResponse(data: Record<string, unknown>) {
  return {
    ok: true,
    json: async () => ({ Data: data }),
  };
}

describe('FiveMAPI', () => {
  beforeEach(() => {
    vi.resetModules();
    mockFetch.mockReset();
  });

  it('getServerInfo returns parsed server data', async () => {
    mockFetch.mockResolvedValue(makeCfxResponse({
      hostname: 'Meu Servidor RP',
      clients: 42,
      svMaxclients: 64,
      mapname: 'fivem-map-skater',
    }));

    const { getServerInfo } = await import('../../src/fivem/FiveMAPI.js');
    const info = await getServerInfo('abc123');

    expect(info).toEqual({
      name: 'Meu Servidor RP',
      playersOnline: 42,
      maxPlayers: 64,
      mapName: 'fivem-map-skater',
      online: true,
    });
    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining('abc123'),
    );
  });

  it('getServerInfo returns null on non-ok response', async () => {
    mockFetch.mockResolvedValue({ ok: false });
    const { getServerInfo } = await import('../../src/fivem/FiveMAPI.js');
    expect(await getServerInfo('bad')).toBeNull();
  });

  it('getServerInfo returns null on network error', async () => {
    mockFetch.mockRejectedValue(new Error('ECONNREFUSED'));
    const { getServerInfo } = await import('../../src/fivem/FiveMAPI.js');
    expect(await getServerInfo('bad')).toBeNull();
  });

  it('getServerInfo returns null when Data is missing', async () => {
    mockFetch.mockResolvedValue({ ok: true, json: async () => ({}) });
    const { getServerInfo } = await import('../../src/fivem/FiveMAPI.js');
    expect(await getServerInfo('abc')).toBeNull();
  });
});
