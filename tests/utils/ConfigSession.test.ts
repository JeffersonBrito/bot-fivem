import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ConfigSessionManager } from '../../src/utils/ConfigSession.js';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('ConfigSessionManager', () => {
  it('creates a session and returns it', () => {
    const mgr = new ConfigSessionManager();
    const onExpire = vi.fn();
    mgr.create('guild1', 'user1', onExpire);
    expect(mgr.has('guild1', 'user1')).toBe(true);
  });

  it('destroys an existing session', () => {
    const mgr = new ConfigSessionManager();
    const onExpire = vi.fn();
    mgr.create('guild1', 'user1', onExpire);
    mgr.destroy('guild1', 'user1');
    expect(mgr.has('guild1', 'user1')).toBe(false);
    expect(onExpire).not.toHaveBeenCalled();
  });

  it('calls onExpire and removes session after timeout', () => {
    const mgr = new ConfigSessionManager(300_000); // 5min
    const onExpire = vi.fn();
    mgr.create('guild1', 'user1', onExpire);

    vi.advanceTimersByTime(300_001);

    expect(onExpire).toHaveBeenCalledOnce();
    expect(mgr.has('guild1', 'user1')).toBe(false);
  });

  it('resets timeout on refresh', () => {
    const mgr = new ConfigSessionManager(300_000);
    const onExpire = vi.fn();
    mgr.create('guild1', 'user1', onExpire);

    vi.advanceTimersByTime(200_000);
    mgr.refresh('guild1', 'user1');
    vi.advanceTimersByTime(200_000);

    // Should NOT have expired yet (refreshed at 200s, so expires at 400s total)
    expect(onExpire).not.toHaveBeenCalled();

    vi.advanceTimersByTime(100_001);
    expect(onExpire).toHaveBeenCalledOnce();
  });

  it('ignores refresh on non-existent session', () => {
    const mgr = new ConfigSessionManager();
    expect(() => mgr.refresh('guild1', 'nobody')).not.toThrow();
  });
});
