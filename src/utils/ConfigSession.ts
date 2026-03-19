const DEFAULT_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutos

interface Session {
  timer: NodeJS.Timeout;
  onExpire: () => void;
}

export class ConfigSessionManager {
  private sessions = new Map<string, Session>();
  private timeoutMs: number;

  constructor(timeoutMs = DEFAULT_TIMEOUT_MS) {
    this.timeoutMs = timeoutMs;
  }

  private key(guildId: string, userId: string): string {
    return `${guildId}:${userId}`;
  }

  create(guildId: string, userId: string, onExpire: () => void): void {
    const k = this.key(guildId, userId);
    this.clearTimer(k);

    const timer = setTimeout(() => {
      onExpire();
      this.sessions.delete(k);
    }, this.timeoutMs);

    this.sessions.set(k, { timer, onExpire });
  }

  refresh(guildId: string, userId: string): void {
    const k = this.key(guildId, userId);
    const session = this.sessions.get(k);
    if (!session) return;
    this.create(guildId, userId, session.onExpire);
  }

  destroy(guildId: string, userId: string): void {
    const k = this.key(guildId, userId);
    this.clearTimer(k);
    this.sessions.delete(k);
  }

  has(guildId: string, userId: string): boolean {
    return this.sessions.has(this.key(guildId, userId));
  }

  private clearTimer(key: string): void {
    const existing = this.sessions.get(key);
    if (existing) clearTimeout(existing.timer);
  }
}

// Instância global compartilhada por todo o bot
export const configSessions = new ConfigSessionManager();
