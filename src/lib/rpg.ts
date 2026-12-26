import type {
  AppState,
  CharacterClassId,
  CharacterProfile,
  DailyQuest,
  DailyQuestState,
  SkillKey,
  CEFRLevel,
} from '../types/domain';
import { todayIsoDate, addDays } from './sm2';

export interface CharacterClassMeta {
  id: CharacterClassId;
  name: string;
  tagline: string;
  bonusSkill: SkillKey;
  bonusLabel: string;
  color: string;
}

export const CHARACTER_CLASSES: Record<CharacterClassId, CharacterClassMeta> = {
  scholar: {
    id: 'scholar',
    name: 'Scholar',
    tagline: 'Masters nuance in reading passages and complex grammar.',
    bonusSkill: 'reading',
    bonusLabel: '+15% EXP on Reading & Grammar',
    color: '#1d6478',
  },
  orator: {
    id: 'orator',
    name: 'Orator',
    tagline: 'Commands rhythm, pronunciation, and attentive listening.',
    bonusSkill: 'speaking',
    bonusLabel: '+15% EXP on Speaking & Listening',
    color: '#9e3232',
  },
  explorer: {
    id: 'explorer',
    name: 'Explorer',
    tagline: 'Expands the lexicon across domains and live web sources.',
    bonusSkill: 'vocab',
    bonusLabel: '+15% EXP on Vocab & Reviews',
    color: '#2e6b52',
  },
  chronicler: {
    id: 'chronicler',
    name: 'Chronicler',
    tagline: 'Crafts structured arguments and crisp academic prose.',
    bonusSkill: 'writing',
    bonusLabel: '+15% EXP on Writing Studio',
    color: '#5e3d78',
  },
};

export interface BadgeDef {
  id: string;
  title: string;
  description: string;
  check: (c: CharacterProfile, state: AppState) => boolean;
}

export const BADGE_DEFINITIONS: BadgeDef[] = [
  {
    id: 'first-steps',
    title: 'Guild Initiate',
    description: 'Complete your first quest or quiz session.',
    check: (c) => c.sessionsCompleted >= 1,
  },
  {
    id: 'streak-3',
    title: 'Steady Flame',
    description: 'Maintain a 3-day study streak.',
    check: (c) => c.bestStreak >= 3,
  },
  {
    id: 'streak-7',
    title: 'Iron Lantern',
    description: 'Maintain a 7-day study streak.',
    check: (c) => c.bestStreak >= 7,
  },
  {
    id: 'audio-sleuth',
    title: 'Audio Sleuth',
    description: 'Finish 3 Listening missions.',
    check: (c) => c.listeningCount >= 3,
  },
  {
    id: 'voice-pioneer',
    title: 'Voice Pioneer',
    description: 'Finish 3 Speaking or shadowing drills.',
    check: (c) => c.speakingCount >= 3,
  },
  {
    id: 'wordsmith',
    title: 'Wordsmith',
    description: 'Submit 3 timed Writing drafts.',
    check: (c) => c.writingCount >= 3,
  },
  {
    id: 'deep-reader',
    title: 'Cartographer',
    description: 'Complete 3 Reading passages.',
    check: (c) => c.readingCount >= 3,
  },
  {
    id: 'web-curator',
    title: 'Archive Seeker',
    description: 'Save 3 items from Web Lookup into your library.',
    check: (c) => c.webSaves >= 3,
  },
  {
    id: 'boss-slayer',
    title: 'Boss Slayer',
    description: 'Defeat a Timed Mock Exam Boss.',
    check: (c) => c.bossWins >= 1,
  },
  {
    id: 'cefr-placed',
    title: 'Charted Rank',
    description: 'Complete the Placement Test to estimate your CEFR tier.',
    check: (c) => c.estimatedCefr !== null,
  },
  {
    id: 'level-5',
    title: 'Vanguard Scholar',
    description: 'Reach Character Level 5.',
    check: (c) => getLevelInfo(c.totalXp).level >= 5,
  },
  {
    id: 'vault-keeper',
    title: 'Vault Keeper',
    description: 'Build a Mistake & Vocab Vault of 10+ cards.',
    check: (_c, s) => s.cards.length >= 10,
  },
];

export interface LevelInfo {
  level: number;
  currentLevelXp: number;
  xpForNextLevel: number;
  progressPct: number;
  title: string;
}

const RANK_TITLES: { minLevel: number; title: string }[] = [
  { minLevel: 1, title: 'Apprentice' },
  { minLevel: 3, title: 'Wayfarer' },
  { minLevel: 5, title: 'Scribe' },
  { minLevel: 8, title: 'Sentinel' },
  { minLevel: 12, title: 'Orator' },
  { minLevel: 16, title: 'Polyglot' },
  { minLevel: 20, title: 'Grandmaster' },
];

export function xpNeededForLevel(level: number): number {
  return 100 + (level - 1) * 65;
}

export function getRankTitle(level: number): string {
  let chosen = RANK_TITLES[0].title;
  for (const tier of RANK_TITLES) {
    if (level >= tier.minLevel) chosen = tier.title;
  }
  return chosen;
}

export function getLevelInfo(totalXp: number): LevelInfo {
  const safeXp = Math.max(0, Math.floor(totalXp));
  let level = 1;
  let remaining = safeXp;
  while (remaining >= xpNeededForLevel(level)) {
    remaining -= xpNeededForLevel(level);
    level += 1;
    if (level >= 99) break;
  }
  const xpForNextLevel = xpNeededForLevel(level);
  const progressPct = Math.min(100, Math.round((remaining / xpForNextLevel) * 100));
  return {
    level,
    currentLevelXp: remaining,
    xpForNextLevel,
    progressPct,
    title: getRankTitle(level),
  };
}

export function applyClassXpBonus(
  classId: CharacterClassId,
  skill: SkillKey | 'boss' | 'placement' | 'quest',
  baseXp: number,
): number {
  const bonusSkills: Record<CharacterClassId, (SkillKey | 'boss' | 'placement' | 'quest')[]> = {
    scholar: ['reading', 'grammar'],
    orator: ['speaking', 'listening'],
    explorer: ['vocab'],
    chronicler: ['writing'],
  };
  const multiplier = bonusSkills[classId].includes(skill) ? 1.15 : 1;
  return Math.round(baseXp * multiplier);
}

export function updateStreak(character: CharacterProfile, now = new Date()): CharacterProfile {
  const today = todayIsoDate(now);
  if (character.lastActiveDate === today) {
    return character;
  }
  const yesterday = addDays(today, -1);
  const nextStreak = character.lastActiveDate === yesterday ? character.streakDays + 1 : 1;
  const activeSet = new Set(character.activeDates);
  activeSet.add(today);
  const activeDates = Array.from(activeSet).sort().slice(-30);
  return {
    ...character,
    streakDays: nextStreak,
    bestStreak: Math.max(character.bestStreak, nextStreak),
    lastActiveDate: today,
    activeDates,
  };
}

export function buildDailyQuests(date = todayIsoDate()): DailyQuestState {
  const quests: DailyQuest[] = [
    {
      id: 'q-listening',
      title: 'Tuned Ear',
      description: 'Complete 1 Listening comprehension drill.',
      skill: 'listening',
      target: 1,
      progress: 0,
      xpReward: 45,
      claimed: false,
    },
    {
      id: 'q-speaking',
      title: 'Voice of the Guild',
      description: 'Finish 1 Speaking or shadowing prompt.',
      skill: 'speaking',
      target: 1,
      progress: 0,
      xpReward: 50,
      claimed: false,
    },
    {
      id: 'q-reading-or-writing',
      title: 'Scholarly Proof',
      description: 'Complete 1 Reading passage or Writing draft.',
      skill: 'reading',
      target: 1,
      progress: 0,
      xpReward: 55,
      claimed: false,
    },
    {
      id: 'q-vocab-review',
      title: 'Keep the Vault Sharp',
      description: 'Answer or review 3 Grammar / Vault cards.',
      skill: 'vocab',
      target: 3,
      progress: 0,
      xpReward: 40,
      claimed: false,
    },
  ];
  return { date, quests };
}

export function ensureDailyQuests(state: DailyQuestState, now = new Date()): DailyQuestState {
  const today = todayIsoDate(now);
  if (state.date === today && state.quests.length > 0) return state;
  return buildDailyQuests(today);
}

export function advanceDailyQuests(
  daily: DailyQuestState,
  skill: SkillKey | 'any',
  amount = 1,
): DailyQuestState {
  return {
    ...daily,
    quests: daily.quests.map((q) => {
      const match =
        q.skill === skill ||
        (q.id === 'q-reading-or-writing' && (skill === 'reading' || skill === 'writing')) ||
        (q.id === 'q-vocab-review' && (skill === 'vocab' || skill === 'grammar'));
      if (!match || q.claimed) return q;
      return {
        ...q,
        progress: Math.min(q.target, q.progress + amount),
      };
    }),
  };
}

export function evaluateNewBadges(state: AppState): string[] {
  const unlocked = new Set(state.character.unlockedBadges);
  const newlyUnlocked: string[] = [];
  for (const def of BADGE_DEFINITIONS) {
    if (!unlocked.has(def.id) && def.check(state.character, state)) {
      newlyUnlocked.push(def.id);
    }
  }
  return newlyUnlocked;
}

export function estimateCefrFromScore(scorePct: number): CEFRLevel {
  if (scorePct >= 85) return 'C1';
  if (scorePct >= 65) return 'B2';
  if (scorePct >= 42) return 'B1';
  return 'A2';
}

export function clampStat(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function createInitialCharacter(name = 'Adventurer'): CharacterProfile {
  return {
    name,
    classId: 'scholar',
    totalXp: 0,
    stats: {
      listening: 20,
      speaking: 18,
      reading: 22,
      writing: 18,
      grammar: 22,
      vocab: 24,
    },
    streakDays: 0,
    bestStreak: 0,
    lastActiveDate: null,
    activeDates: [],
    estimatedCefr: null,
    unlockedBadges: [],
    bossWins: 0,
    sessionsCompleted: 0,
    correctAnswers: 0,
    totalAnswers: 0,
    webSaves: 0,
    writingCount: 0,
    speakingCount: 0,
    listeningCount: 0,
    readingCount: 0,
  };
}

export const SKILL_LABELS: Record<SkillKey, string> = {
  listening: 'Listening',
  speaking: 'Speaking',
  reading: 'Reading',
  writing: 'Writing',
  grammar: 'Grammar',
  vocab: 'Vocab',
};

export const SKILL_COLORS: Record<SkillKey, string> = {
  listening: '#1d6478',
  speaking: '#9e3232',
  reading: '#2e6b52',
  writing: '#5e3d78',
  grammar: '#b88322',
  vocab: '#1d3557',
};
