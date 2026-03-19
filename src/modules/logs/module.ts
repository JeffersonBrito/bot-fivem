// src/modules/logs/module.ts
import type { BotModule } from '../../core/types.js';

// O módulo de logs não tem slash commands nem interaction handlers próprios.
// Apenas exporta events para listeners futuros (badge, boost — Fase 4).
export const logsModule: BotModule = {
  commands: [],
  events: [],
  interactions: {},
};
