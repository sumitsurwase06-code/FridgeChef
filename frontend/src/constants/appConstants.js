export const APP_META = Object.freeze({
  NAME: 'FridgeChef AI',
  BRAND_MARK: 'fridgechef',
  TAGLINE: 'Your ingredients. Endless possibilities.',
  SUB_TAGLINE: 'Scan. Discover. Cook.',
  HERO_HEADLINE: 'Cook Beyond Limits',
  HERO_DESCRIPTION:
    'See what needs using first, find recipes that fit your pantry and follow each step from prep to plate.',
  VERSION: '1.0.0',
});

export const API_ENDPOINTS = Object.freeze({
  ROOT: '/',
  HEALTH: '/health',
  READY: '/ready',
});

export const SECTION_IDS = Object.freeze({
  HOW_IT_WORKS: 'how-it-works',
  RECIPES: 'recipes',
  FEATURES: 'features',
  ZERO_WASTE: 'zero-waste',
  SYSTEM_STATUS: 'system-status',
});

export const SYSTEM_STATES = Object.freeze({
  IDLE: 'idle',
  LOADING: 'loading',
  OPERATIONAL: 'operational',
  DEGRADED: 'degraded',
  UNAVAILABLE: 'unavailable',
});
