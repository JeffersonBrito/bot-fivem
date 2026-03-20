export type AutoSession = {
  userId: string;
  guildId: string;
  submissionId: string;
  index: number;
  correctCount: number;
  channelId: string;
};

const sessions = new Map<string, AutoSession>();

function key(guildId: string, userId: string) {
  return `${guildId}:${userId}`;
}

export function getSession(guildId: string, userId: string): AutoSession | undefined {
  return sessions.get(key(guildId, userId));
}

export function setSession(session: AutoSession): void {
  sessions.set(key(session.guildId, session.userId), session);
}

export function clearSession(guildId: string, userId: string): void {
  sessions.delete(key(guildId, userId));
}
