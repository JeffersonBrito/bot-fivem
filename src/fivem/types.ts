// src/fivem/types.ts

export interface FiveMStructure {
  /** Verifica WL pelo Discord ID (quando coluna discord está no FiveM DB) */
  checkWhitelist(discordId: string): Promise<boolean>;
  /** Define WL pelo HEX/Steam — usado em /release antes do usuário entrar no jogo */
  setWhitelistByHex(hexId: string, value: boolean): Promise<void>;
  /** Define WL pelo Discord ID — usado na revogação automática (guildMemberRemove) */
  setWhitelistByDiscord(discordId: string, value: boolean): Promise<void>;
  /** Verifica se o usuário está banido no FiveM DB */
  isBanned(discordId: string): Promise<boolean>;
  /** Retorna hex/Steam ID e contagem de personagens, ou null se não encontrado */
  getPlayerInfo(discordId: string): Promise<{ hexId: string; charCount: number } | null>;
}

export interface ServerInfo {
  name: string;
  playersOnline: number;
  maxPlayers: number;
  mapName: string;
  online: boolean;
}
