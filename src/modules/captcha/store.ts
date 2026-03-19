// src/modules/captcha/store.ts

export interface CaptchaSession {
  code: string;
  attempts: number;
  channelId: string;
  channelMessageId: string;
}

const CAPTCHA_TIMEOUT_MS = 10 * 60 * 1000; // 10 minutes

interface StoredSession extends CaptchaSession {
  timer: ReturnType<typeof setTimeout>;
}

const sessions = new Map<string, StoredSession>();

export function createSession(
  key: string,
  data: CaptchaSession,
  onExpire: () => void,
): void {
  if (sessions.has(key)) deleteSession(key);

  const timer = setTimeout(() => {
    sessions.delete(key);
    onExpire();
  }, CAPTCHA_TIMEOUT_MS);

  sessions.set(key, { ...data, timer });
}

export function getSession(key: string): CaptchaSession | undefined {
  const stored = sessions.get(key);
  if (!stored) return undefined;
  const { timer: _timer, ...session } = stored;
  return session;
}

export function updateSession(
  key: string,
  updates: Partial<Pick<CaptchaSession, 'code' | 'attempts'>>,
): void {
  const stored = sessions.get(key);
  if (!stored) return;
  Object.assign(stored, updates);
}

export function deleteSession(key: string): void {
  const stored = sessions.get(key);
  if (!stored) return;
  clearTimeout(stored.timer);
  sessions.delete(key);
}
