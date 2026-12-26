import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type {
  AppSettings,
  AppState,
  CEFRLevel,
  CharacterClassId,
  KnowledgeBundle,
  LevelUpEvent,
  ReadingPassage,
  SkillKey,
  SM2Card,
  VocabItem,
  WritingSubmission,
} from '../types/domain';
import {
  advanceDailyQuests,
  applyClassXpBonus,
  clampStat,
  ensureDailyQuests,
  evaluateNewBadges,
  getLevelInfo,
  updateStreak,
} from '../lib/rpg';
import { createSM2Card, isCardDue, reviewSM2Card, type ReviewRating } from '../lib/sm2';
import { createInitialState, loadAppState, saveAppState } from '../lib/storage';
import { createSeedKnowledgeBundle, loadLocalKnowledgeBundle } from '../lib/knowledgeAdapter';
import { playSfx } from '../lib/soundFx';

interface RewardInput {
  skill: SkillKey | 'boss' | 'placement' | 'quest';
  xp: number;
  label: string;
  statDelta?: number;
  correct?: number;
  total?: number;
  incrementCounter?: 'listening' | 'speaking' | 'reading' | 'writing';
  advanceQuestSkill?: SkillKey;
  advanceQuestAmount?: number;
}

interface GameContextValue {
  state: AppState;
  knowledge: KnowledgeBundle;
  knowledgeLoading: boolean;
  dueCardsCount: number;
  levelUpEvent: LevelUpEvent | null;
  clearLevelUpEvent: () => void;
  awardReward: (input: RewardInput) => number;
  claimDailyQuest: (questId: string) => void;
  addMistakeCard: (card: {
    id: string;
    skill: SkillKey;
    front: string;
    back: string;
    context?: string;
    cefr?: CEFRLevel;
  }) => void;
  addVocabCard: (item: VocabItem) => void;
  reviewCard: (cardId: string, rating: ReviewRating) => void;
  deleteCard: (cardId: string) => void;
  saveWritingSubmission: (sub: WritingSubmission) => void;
  saveWebVocab: (item: VocabItem) => void;
  saveWebPassage: (passage: ReadingPassage) => void;
  savePersonalNote: (note: { title: string; content: string; tag: string }) => void;
  deletePersonalVocab: (id: string) => void;
  recordPlacement: (cefr: CEFRLevel, scorePct: number, bySkill: Partial<Record<SkillKey, number>>) => void;
  recordBossResult: (bossName: string, victory: boolean, scorePct: number, xpEarned: number) => void;
  updateCharacter: (patch: { name?: string; classId?: CharacterClassId }) => void;
  updateSettings: (patch: Partial<AppSettings>) => void;
  importState: (next: AppState) => void;
  resetAllProgress: () => void;
  refreshKnowledge: () => Promise<void>;
}

const GameContext = createContext<GameContextValue | null>(null);

export function GameProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [knowledge, setKnowledge] = useState<KnowledgeBundle>(() => createSeedKnowledgeBundle());
  const [knowledgeLoading, setKnowledgeLoading] = useState<boolean>(false);
  const [levelUpEvent, setLevelUpEvent] = useState<LevelUpEvent | null>(null);

  const refreshKnowledge = useCallback(async () => {
    setKnowledgeLoading(true);
    try {
      const loaded = await loadLocalKnowledgeBundle();
      setKnowledge(loaded);
    } finally {
      setKnowledgeLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshKnowledge();
  }, [refreshKnowledge]);

  useEffect(() => {
    saveAppState(state);
  }, [state]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', state.settings.theme);
  }, [state.settings.theme]);

  const mergedKnowledge = useMemo<KnowledgeBundle>(() => {
    const vocabMap = new Map<string, VocabItem>();
    for (const v of knowledge.vocab) vocabMap.set(v.word.toLowerCase(), v);
    for (const v of state.library.vocab) vocabMap.set(v.word.toLowerCase(), v);
    return {
      ...knowledge,
      vocab: Array.from(vocabMap.values()),
      reading: [...state.library.passages, ...knowledge.reading],
    };
  }, [knowledge, state.library.vocab, state.library.passages]);

  const dueCardsCount = useMemo(
    () => state.cards.filter((c) => isCardDue(c)).length,
    [state.cards],
  );

  const applyPostUpdateCelebration = useCallback((prev: AppState, next: AppState, soundOn: boolean) => {
    const oldLvl = getLevelInfo(prev.character.totalXp);
    const newLvl = getLevelInfo(next.character.totalXp);
    const newBadges = evaluateNewBadges(next);
    if (newBadges.length > 0) {
      next = {
        ...next,
        character: {
          ...next.character,
          unlockedBadges: [...next.character.unlockedBadges, ...newBadges],
        },
      };
    }
    if (newLvl.level > oldLvl.level || newBadges.length > 0) {
      playSfx('levelup', soundOn);
      setLevelUpEvent({
        oldLevel: oldLvl.level,
        newLevel: newLvl.level,
        newTitle: newLvl.title,
        newBadges,
      });
    }
    return next;
  }, []);

  const awardReward = useCallback(
    (input: RewardInput): number => {
      let granted = 0;
      setState((prev) => {
        const xp = applyClassXpBonus(prev.character.classId, input.skill, input.xp);
        granted = xp;
        let char = updateStreak(prev.character);
        const stats = { ...char.stats };
        if (input.statDelta && input.skill in stats) {
          const sk = input.skill as SkillKey;
          stats[sk] = clampStat(stats[sk] + input.statDelta);
        }
        char = {
          ...char,
          totalXp: char.totalXp + xp,
          stats,
          sessionsCompleted: char.sessionsCompleted + 1,
          correctAnswers: char.correctAnswers + (input.correct ?? 0),
          totalAnswers: char.totalAnswers + (input.total ?? 0),
          listeningCount: char.listeningCount + (input.incrementCounter === 'listening' ? 1 : 0),
          speakingCount: char.speakingCount + (input.incrementCounter === 'speaking' ? 1 : 0),
          readingCount: char.readingCount + (input.incrementCounter === 'reading' ? 1 : 0),
          writingCount: char.writingCount + (input.incrementCounter === 'writing' ? 1 : 0),
        };
        const daily = input.advanceQuestSkill
          ? advanceDailyQuests(ensureDailyQuests(prev.dailyQuests), input.advanceQuestSkill, input.advanceQuestAmount ?? 1)
          : ensureDailyQuests(prev.dailyQuests);

        const next: AppState = {
          ...prev,
          character: char,
          dailyQuests: daily,
          history: [
            {
              id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              skill: input.skill,
              label: input.label,
              xp,
              timestamp: new Date().toISOString(),
            },
            ...prev.history,
          ].slice(0, 40),
        };
        return applyPostUpdateCelebration(prev, next, prev.settings.soundEnabled);
      });
      playSfx('xp', state.settings.soundEnabled);
      return granted;
    },
    [applyPostUpdateCelebration, state.settings.soundEnabled],
  );

  const claimDailyQuest = useCallback(
    (questId: string) => {
      setState((prev) => {
        const daily = ensureDailyQuests(prev.dailyQuests);
        const quest = daily.quests.find((q) => q.id === questId);
        if (!quest || quest.claimed || quest.progress < quest.target) return prev;
        playSfx('claim', prev.settings.soundEnabled);
        const next: AppState = {
          ...prev,
          character: {
            ...updateStreak(prev.character),
            totalXp: prev.character.totalXp + quest.xpReward,
          },
          dailyQuests: {
            ...daily,
            quests: daily.quests.map((q) => (q.id === questId ? { ...q, claimed: true } : q)),
          },
          history: [
            {
              id: `quest-${Date.now()}`,
              skill: 'quest' as const,
              label: `Daily Quest: ${quest.title}`,
              xp: quest.xpReward,
              timestamp: new Date().toISOString(),
            },
            ...prev.history,
          ].slice(0, 40),
        };
        return applyPostUpdateCelebration(prev, next, prev.settings.soundEnabled);
      });
    },
    [applyPostUpdateCelebration],
  );

  const upsertCard = useCallback((card: SM2Card) => {
    setState((prev) => {
      const exists = prev.cards.some((c) => c.id === card.id || (c.kind === card.kind && c.front.toLowerCase() === card.front.toLowerCase()));
      if (exists) return prev;
      const next: AppState = { ...prev, cards: [card, ...prev.cards] };
      return applyPostUpdateCelebration(prev, next, prev.settings.soundEnabled);
    });
  }, [applyPostUpdateCelebration]);

  const addMistakeCard = useCallback(
    (input: { id: string; skill: SkillKey; front: string; back: string; context?: string; cefr?: CEFRLevel }) => {
      upsertCard(createSM2Card({ ...input, kind: 'mistake' }));
    },
    [upsertCard],
  );

  const addVocabCard = useCallback(
    (item: VocabItem) => {
      upsertCard(
        createSM2Card({
          id: `vocab-${item.word.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
          kind: 'vocab',
          skill: 'vocab',
          front: item.word,
          back: `${item.pos} — ${item.definition}`,
          context: item.example,
          cefr: item.cefr,
        }),
      );
    },
    [upsertCard],
  );

  const reviewCard = useCallback(
    (cardId: string, rating: ReviewRating) => {
      setState((prev) => {
        const updatedCards = prev.cards.map((c) => (c.id === cardId ? reviewSM2Card(c, rating) : c));
        const daily = advanceDailyQuests(ensureDailyQuests(prev.dailyQuests), 'vocab', 1);
        const xp = rating >= 3 ? 12 : 6;
        const next: AppState = {
          ...prev,
          character: {
            ...updateStreak(prev.character),
            totalXp: prev.character.totalXp + xp,
            stats: {
              ...prev.character.stats,
              vocab: clampStat(prev.character.stats.vocab + (rating >= 3 ? 1 : 0)),
            },
          },
          dailyQuests: daily,
          cards: updatedCards,
        };
        return applyPostUpdateCelebration(prev, next, prev.settings.soundEnabled);
      });
    },
    [applyPostUpdateCelebration],
  );

  const deleteCard = useCallback((cardId: string) => {
    setState((prev) => ({ ...prev, cards: prev.cards.filter((c) => c.id !== cardId) }));
  }, []);

  const saveWritingSubmission = useCallback((sub: WritingSubmission) => {
    setState((prev) => ({
      ...prev,
      writings: [sub, ...prev.writings].slice(0, 30),
    }));
  }, []);

  const saveWebVocab = useCallback(
    (item: VocabItem) => {
      setState((prev) => {
        const exists = prev.library.vocab.some((v) => v.word.toLowerCase() === item.word.toLowerCase());
        const nextVocab = exists ? prev.library.vocab : [item, ...prev.library.vocab];
        const cardExists = prev.cards.some((c) => c.front.toLowerCase() === item.word.toLowerCase());
        const nextCards = cardExists
          ? prev.cards
          : [
              createSM2Card({
                id: `webcard-${item.word.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
                kind: 'vocab',
                skill: 'vocab',
                front: item.word,
                back: `${item.pos} — ${item.definition}`,
                context: item.example,
                cefr: item.cefr,
              }),
              ...prev.cards,
            ];
        const next: AppState = {
          ...prev,
          character: {
            ...updateStreak(prev.character),
            totalXp: prev.character.totalXp + (exists ? 0 : 18),
            webSaves: prev.character.webSaves + (exists ? 0 : 1),
          },
          library: { ...prev.library, vocab: nextVocab },
          cards: nextCards,
        };
        return applyPostUpdateCelebration(prev, next, prev.settings.soundEnabled);
      });
    },
    [applyPostUpdateCelebration],
  );

  const saveWebPassage = useCallback(
    (passage: ReadingPassage) => {
      setState((prev) => {
        const exists = prev.library.passages.some((p) => p.title.toLowerCase() === passage.title.toLowerCase());
        if (exists) return prev;
        const next: AppState = {
          ...prev,
          character: {
            ...updateStreak(prev.character),
            totalXp: prev.character.totalXp + 20,
            webSaves: prev.character.webSaves + 1,
          },
          library: { ...prev.library, passages: [passage, ...prev.library.passages] },
        };
        return applyPostUpdateCelebration(prev, next, prev.settings.soundEnabled);
      });
    },
    [applyPostUpdateCelebration],
  );

  const savePersonalNote = useCallback((note: { title: string; content: string; tag: string }) => {
    setState((prev) => ({
      ...prev,
      library: {
        ...prev.library,
        notes: [
          { ...note, id: `note-${Date.now()}`, createdAt: new Date().toISOString() },
          ...prev.library.notes,
        ],
      },
    }));
  }, []);

  const deletePersonalVocab = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      library: { ...prev.library, vocab: prev.library.vocab.filter((v) => v.id !== id) },
    }));
  }, []);

  const recordPlacement = useCallback(
    (cefr: CEFRLevel, scorePct: number, bySkill: Partial<Record<SkillKey, number>>) => {
      setState((prev) => {
        const nextStats = { ...prev.character.stats };
        (Object.entries(bySkill) as [SkillKey, number][]).forEach(([k, val]) => {
          nextStats[k] = clampStat(Math.round(nextStats[k] * 0.35 + val * 0.65));
        });
        const next: AppState = {
          ...prev,
          character: {
            ...updateStreak(prev.character),
            estimatedCefr: cefr,
            totalXp: prev.character.totalXp + 120,
            stats: nextStats,
            sessionsCompleted: prev.character.sessionsCompleted + 1,
          },
          placementHistory: [
            { date: new Date().toISOString(), cefr, scorePct, bySkill },
            ...prev.placementHistory,
          ].slice(0, 10),
          history: [
            {
              id: `plc-${Date.now()}`,
              skill: 'placement' as const,
              label: `Placement Test: CEFR ${cefr} (${scorePct}%)`,
              xp: 120,
              timestamp: new Date().toISOString(),
            },
            ...prev.history,
          ].slice(0, 40),
        };
        return applyPostUpdateCelebration(prev, next, prev.settings.soundEnabled);
      });
    },
    [applyPostUpdateCelebration],
  );

  const recordBossResult = useCallback(
    (bossName: string, victory: boolean, scorePct: number, xpEarned: number) => {
      setState((prev) => {
        const next: AppState = {
          ...prev,
          character: {
            ...updateStreak(prev.character),
            totalXp: prev.character.totalXp + xpEarned,
            bossWins: prev.character.bossWins + (victory ? 1 : 0),
            sessionsCompleted: prev.character.sessionsCompleted + 1,
          },
          bossHistory: [
            { date: new Date().toISOString(), bossName, victory, scorePct, xpEarned },
            ...prev.bossHistory,
          ].slice(0, 15),
          history: [
            {
              id: `boss-${Date.now()}`,
              skill: 'boss' as const,
              label: `${victory ? 'Defeated' : 'Challenged'} ${bossName} (${scorePct}%)`,
              xp: xpEarned,
              timestamp: new Date().toISOString(),
            },
            ...prev.history,
          ].slice(0, 40),
        };
        return applyPostUpdateCelebration(prev, next, prev.settings.soundEnabled);
      });
    },
    [applyPostUpdateCelebration],
  );

  const updateCharacter = useCallback((patch: { name?: string; classId?: CharacterClassId }) => {
    setState((prev) => ({
      ...prev,
      character: {
        ...prev.character,
        ...(patch.name !== undefined ? { name: patch.name.trim() || 'Adventurer' } : {}),
        ...(patch.classId ? { classId: patch.classId } : {}),
      },
    }));
  }, []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setState((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
  }, []);

  const importState = useCallback((next: AppState) => {
    setState(next);
  }, []);

  const resetAllProgress = useCallback(() => {
    setState(createInitialState());
  }, []);

  const value: GameContextValue = {
    state,
    knowledge: mergedKnowledge,
    knowledgeLoading,
    dueCardsCount,
    levelUpEvent,
    clearLevelUpEvent: () => setLevelUpEvent(null),
    awardReward,
    claimDailyQuest,
    addMistakeCard,
    addVocabCard,
    reviewCard,
    deleteCard,
    saveWritingSubmission,
    saveWebVocab,
    saveWebPassage,
    savePersonalNote,
    deletePersonalVocab,
    recordPlacement,
    recordBossResult,
    updateCharacter,
    updateSettings,
    importState,
    resetAllProgress,
    refreshKnowledge,
  };

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame(): GameContextValue {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame must be used inside GameProvider');
  return ctx;
}
