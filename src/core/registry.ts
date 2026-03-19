// src/core/registry.ts
// Importa todos os módulos e consolida commands, events e interactions.
// Ao adicionar um novo módulo, basta importá-lo aqui.

import type { BotModule } from './types.js';
import { panelModule } from '../modules/panel/module.js';
import { whitelistModule } from '../modules/whitelist/module.js';
import { logsModule } from '../modules/logs/module.js';
import { captchaModule } from '../modules/captcha/module.js';
import { releaseModule } from '../modules/release/module.js';
import { suspectModule } from '../modules/suspect/module.js';
import { utilsModule } from '../modules/utils/module.js';
import { suggestionsModule } from '../modules/suggestions/module.js';
import { serverInfoModule } from '../modules/server-info/module.js';
import { ticketsModule } from '../modules/tickets/module.js';

const modules: BotModule[] = [
  panelModule,
  whitelistModule,
  logsModule,
  captchaModule,
  releaseModule,
  suspectModule,
  utilsModule,
  suggestionsModule,
  serverInfoModule,
  ticketsModule,
];

export const allCommands = modules.flatMap((m) => m.commands ?? []);
export const allEvents = modules.flatMap((m) => m.events ?? []);
export const allInteractions = modules.reduce<Record<string, any>>(
  (acc, m) => ({ ...acc, ...(m.interactions ?? {}) }),
  {},
);
