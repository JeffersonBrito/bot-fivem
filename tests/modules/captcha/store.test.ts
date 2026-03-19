// tests/modules/captcha/store.test.ts
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

describe('captcha store', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.resetModules();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('createSession stores a retrievable session', async () => {
    const { createSession, getSession } = await import('../../../src/modules/captcha/store.js');
    createSession(
      'g1:u1',
      { code: 'ABCDE', attempts: 3, channelId: 'ch1', channelMessageId: 'msg1' },
      vi.fn(),
    );
    const s = getSession('g1:u1');
    expect(s).toEqual({ code: 'ABCDE', attempts: 3, channelId: 'ch1', channelMessageId: 'msg1' });
  });

  it('deleteSession removes the session', async () => {
    const { createSession, getSession, deleteSession } = await import('../../../src/modules/captcha/store.js');
    createSession(
      'g1:u2',
      { code: 'ZZZZZ', attempts: 3, channelId: 'ch2', channelMessageId: 'msg2' },
      vi.fn(),
    );
    deleteSession('g1:u2');
    expect(getSession('g1:u2')).toBeUndefined();
  });

  it('updateSession updates code and attempts', async () => {
    const { createSession, getSession, updateSession } = await import('../../../src/modules/captcha/store.js');
    createSession(
      'g1:u3',
      { code: 'AAAAA', attempts: 3, channelId: 'ch3', channelMessageId: 'msg3' },
      vi.fn(),
    );
    updateSession('g1:u3', { code: 'BBBBB', attempts: 2 });
    const s = getSession('g1:u3');
    expect(s?.code).toBe('BBBBB');
    expect(s?.attempts).toBe(2);
  });

  it('calls onExpire callback after 10 minutes and removes session', async () => {
    const { createSession, getSession } = await import('../../../src/modules/captcha/store.js');
    const onExpire = vi.fn();
    createSession(
      'g1:u4',
      { code: 'CCCCC', attempts: 3, channelId: 'ch4', channelMessageId: 'msg4' },
      onExpire,
    );

    vi.advanceTimersByTime(10 * 60 * 1000);

    expect(onExpire).toHaveBeenCalledOnce();
    expect(getSession('g1:u4')).toBeUndefined();
  });

  it('deleteSession clears the timer so onExpire is not called', async () => {
    const { createSession, deleteSession } = await import('../../../src/modules/captcha/store.js');
    const onExpire = vi.fn();
    createSession(
      'g1:u5',
      { code: 'DDDDD', attempts: 3, channelId: 'ch5', channelMessageId: 'msg5' },
      onExpire,
    );
    deleteSession('g1:u5');

    vi.advanceTimersByTime(10 * 60 * 1000);

    expect(onExpire).not.toHaveBeenCalled();
  });
});
