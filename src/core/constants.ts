// src/core/constants.ts
export const CHANNEL_KEYS = {
  LOGS_GENERAL:       'log-geral',
  WHITELIST_REVIEW:   'log-whitelist-review',
  LOG_WHITELIST:      'log-whitelist',
  LOG_TICKETS:        'log-tickets',
  LOG_SUGGESTIONS:    'log-sugestoes',
  LOG_BADGE:          'log-badge',
  LOG_BOOST:          'log-boost',
  LOG_RELEASE:        'log-liberacao',
  LOG_SUSPECT:        'log-suspeitos',
  SUGGESTIONS:        'canal-sugestoes',
  SUGGESTIONS_RESULT: 'canal-sugestoes-resultado',
  CAPTCHA_VERIFY:     'captcha:verify',
  WELCOME:            'canal-boasvindas',
} as const;

export const ROLE_KEYS = {
  VISITOR:           'role-visitante',
  APPROVED_AUTO:     'role-aprovado-auto',
  STAFF_REVIEW:      'role-staff',
  STAFF_RELEASE:     'role-staff-release',
  RELEASED:          'role-liberado',
  SUSPECT:           'role-suspeito',
  CAPTCHA_VERIFIED:  'captcha:role',
} as const;

export type ChannelKey = typeof CHANNEL_KEYS[keyof typeof CHANNEL_KEYS];
export type RoleKey = typeof ROLE_KEYS[keyof typeof ROLE_KEYS];
