import type { AppState } from '../types/domain';
import { buildDailyQuests, createInitialCharacter, ensureDailyQuests } from './rpg';
import { createSM2Card } from './sm2';

export const STORAGE_KEY = 'english_quest_state_v1';

export function createInitialState(): AppState {
  return {
    version: 1,
    character: createInitialCharacter('Adventurer'),
    dailyQuests: buildDailyQuests(),
    cards: [
      createSM2Card({
        id: 'seed-card-mitigate',
        kind: 'vocab',
        skill: 'vocab',
        front: 'mitigate',
        back: 'verb — to make something less severe, serious, or painful.',
        context: 'Clear logging helps engineers mitigate risks during releases.',
        cefr: 'C1',
      }),
      createSM2Card({
        id: 'seed-card-coherent',
        kind: 'vocab',
        skill: 'writing',
        front: 'coherent',
        back: 'adjective — logical, consistent, and clearly connected.',
        context: 'Her essay presented a coherent argument backed by evidence.',
        cefr: 'B2',
      }),
    ],
    writings: [],
    library: {
      vocab: [],
      passages: [],
      notes: [],
    },
    history: [],
    settings: {
      theme: 'light',
      soundEnabled: true,
      preferredAccent: 'en-US',
      preferredSpeed: 1,
    },
    placementHistory: [],
    bossHistory: [],
  };
}

export function loadAppState(): AppState {
  if (typeof window === 'undefined') return createInitialState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    const base = createInitialState();
    return {
      ...base,
      ...parsed,
      character: {
        ...base.character,
        ...(parsed.character ?? {}),
        stats: {
          ...base.character.stats,
          ...(parsed.character?.stats ?? {}),
        },
      },
      dailyQuests: ensureDailyQuests(parsed.dailyQuests ?? base.dailyQuests),
      cards: Array.isArray(parsed.cards) ? parsed.cards : base.cards,
      writings: Array.isArray(parsed.writings) ? parsed.writings : [],
      library: {
        vocab: Array.isArray(parsed.library?.vocab) ? parsed.library!.vocab : [],
        passages: Array.isArray(parsed.library?.passages) ? parsed.library!.passages : [],
        notes: Array.isArray(parsed.library?.notes) ? parsed.library!.notes : [],
      },
      history: Array.isArray(parsed.history) ? parsed.history : [],
      settings: {
        ...base.settings,
        ...(parsed.settings ?? {}),
      },
      placementHistory: Array.isArray(parsed.placementHistory) ? parsed.placementHistory : [],
      bossHistory: Array.isArray(parsed.bossHistory) ? parsed.bossHistory : [],
    };
  } catch {
    return createInitialState();
  }
}

export function saveAppState(state: AppState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors cleanly.
  }
}

export function exportStateAsJson(state: AppState): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      app: 'english-quest',
      data: state,
    },
    null,
    2,
  );
}

export function parseImportedState(raw: string): AppState | null {
  try {
    const parsed = JSON.parse(raw) as { data?: Partial<AppState> } & Partial<AppState>;
    const candidate = parsed.data && typeof parsed.data === 'object' ? parsed.data : parsed;
    if (!candidate.character || typeof candidate.character.totalXp !== 'number') {
      return null;
    }
    const base = createInitialState();
    return {
      ...base,
      ...candidate,
      character: {
        ...base.character,
        ...candidate.character,
        stats: {
          ...base.character.stats,
          ...(candidate.character.stats ?? {}),
        },
      },
      dailyQuests: ensureDailyQuests(candidate.dailyQuests ?? base.dailyQuests),
      cards: Array.isArray(candidate.cards) ? candidate.cards : base.cards,
      writings: Array.isArray(candidate.writings) ? candidate.writings : [],
      library: {
        vocab: Array.isArray(candidate.library?.vocab) ? candidate.library!.vocab : [],
        passages: Array.isArray(candidate.library?.passages) ? candidate.library!.passages : [],
        notes: Array.isArray(candidate.library?.notes) ? candidate.library!.notes : [],
      },
      history: Array.isArray(candidate.history) ? candidate.history : [],
      settings: {
        ...base.settings,
        ...(candidate.settings ?? {}),
      },
      placementHistory: Array.isArray(candidate.placementHistory) ? candidate.placementHistory : [],
      bossHistory: Array.isArray(candidate.bossHistory) ? candidate.bossHistory : [],
    };
  } catch {
    return null;
  }
}
