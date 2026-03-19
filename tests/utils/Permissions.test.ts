// tests/utils/Permissions.test.ts
import { describe, it, expect } from 'vitest';
import { Guards } from '../../src/utils/Permissions.js';

function makeMember(overrides: Record<string, any> = {}) {
  return {
    permissions: {
      has: (flag: string) => overrides.isAdmin ?? false,
    },
    roles: {
      cache: {
        has: (id: string) => (overrides.roleIds ?? []).includes(id),
      },
    },
    ...overrides,
  };
}

describe('Guards.isAdmin', () => {
  it('returns true when member has Administrator', () => {
    const member = makeMember({ isAdmin: true });
    expect(Guards.isAdmin(member as any)).toBe(true);
  });

  it('returns false when member lacks Administrator', () => {
    const member = makeMember({ isAdmin: false });
    expect(Guards.isAdmin(member as any)).toBe(false);
  });
});

describe('Guards.hasRole', () => {
  it('returns true when member has the role', () => {
    const member = makeMember({ roleIds: ['role-123'] });
    expect(Guards.hasRole(member as any, 'role-123')).toBe(true);
  });

  it('returns false when member lacks the role', () => {
    const member = makeMember({ roleIds: [] });
    expect(Guards.hasRole(member as any, 'role-123')).toBe(false);
  });
});

describe('Guards.isFiveMConfigured', () => {
  it('returns true when host and structure are set', () => {
    const settings = { fivemDbHost: 'localhost', fivemDbStructure: 'vrpex' } as any;
    expect(Guards.isFiveMConfigured(settings)).toBe(true);
  });

  it('returns false when host is missing', () => {
    const settings = { fivemDbHost: null, fivemDbStructure: 'vrpex' } as any;
    expect(Guards.isFiveMConfigured(settings)).toBe(false);
  });

  it('returns false when structure is missing', () => {
    const settings = { fivemDbHost: 'localhost', fivemDbStructure: null } as any;
    expect(Guards.isFiveMConfigured(settings)).toBe(false);
  });
});
