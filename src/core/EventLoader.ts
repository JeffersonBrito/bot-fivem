// src/core/EventLoader.ts
import type { Client } from 'discord.js';
import type { EventDefinition } from './types.js';

export function registerEvents(client: Client, events: EventDefinition[]): void {
  for (const event of events) {
    client.on(event.name, event.execute);
  }
  console.log(`📡 ${events.length} event handlers registrados`);
}
