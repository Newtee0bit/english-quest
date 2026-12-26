import type { AppState, CharacterClassId, CEFRLevel, ReadingPassage, SM2Card, VocabItem, WritingSubmission } from '../types/domain';
import { ensureDailyQuests } from './rpg';
import { createInitialState } from './storage';
import { supabase } from './supabase';

export interface CloudPullResult {
  hasRemoteProfile: boolean;
  state: AppState;
}

function maxTimestamp(a?: string, b?: string): number {
  const ta = a ? Date.parse(a) || 0 : 0;
  const tb = b ? Date.parse(b) || 0 : 0;
  return ta >= tb ? 1 : -1;
}

/**
 * Pure conflict-free merge between local and remote states so offline progress is never lost.
 */
export function mergeAppStates(local: AppState, remote: AppState): AppState {
  const useRemoteChar = remote.character.totalXp > local.character.totalXp;
  const primaryChar = useRemoteChar ? remote.character : local.character;
  const secondaryChar = useRemoteChar ? local.character : remote.character;

  const mergedStats = {
    listening: Math.max(local.character.stats.listening, remote.character.stats.listening),
    speaking: Math.max(local.character.stats.speaking, remote.character.stats.speaking),
    reading: Math.max(local.character.stats.reading, remote.character.stats.reading),
    writing: Math.max(local.character.stats.writing, remote.character.stats.writing),
    grammar: Math.max(local.character.stats.grammar, remote.character.stats.grammar),
    vocab: Math.max(local.character.stats.vocab, remote.character.stats.vocab),
  };

  const mergedActiveDates = Array.from(
    new Set([...local.character.activeDates, ...remote.character.activeDates]),
  )
    .sort()
    .slice(-30);

  const mergedBadges = Array.from(
    new Set([...local.character.unlockedBadges, ...remote.character.unlockedBadges]),
  );

  const cardMap = new Map<string, SM2Card>();
  for (const c of local.cards) cardMap.set(c.id, c);
  for (const rc of remote.cards) {
    const existing = cardMap.get(rc.id);
    if (!existing) {
      cardMap.set(rc.id, rc);
    } else if (maxTimestamp(rc.lastReviewedAt || rc.createdAt, existing.lastReviewedAt || existing.createdAt) > 0) {
      cardMap.set(rc.id, rc);
    }
  }

  const writingMap = new Map<string, WritingSubmission>();
  for (const w of local.writings) writingMap.set(w.id, w);
  for (const rw of remote.writings) writingMap.set(rw.id, rw);

  const vocabMap = new Map<string, VocabItem>();
  for (const v of local.library.vocab) vocabMap.set(v.id, v);
  for (const rv of remote.library.vocab) vocabMap.set(rv.id, rv);

  const passageMap = new Map<string, ReadingPassage>();
  for (const p of local.library.passages) passageMap.set(p.id, p);
  for (const rp of remote.library.passages) passageMap.set(rp.id, rp);

  const noteMap = new Map<string, AppState['library']['notes'][number]>();
  for (const n of local.library.notes) noteMap.set(n.id, n);
  for (const rn of remote.library.notes) noteMap.set(rn.id, rn);

  const historyMap = new Map<string, AppState['history'][number]>();
  for (const h of [...local.history, ...remote.history]) historyMap.set(h.id, h);

  const placementMap = new Map<string, AppState['placementHistory'][number]>();
  for (const ph of [...local.placementHistory, ...remote.placementHistory]) {
    placementMap.set(ph.date, ph);
  }

  const bossMap = new Map<string, AppState['bossHistory'][number]>();
  for (const bh of [...local.bossHistory, ...remote.bossHistory]) {
    bossMap.set(bh.date, bh);
  }

  const daily = ensureDailyQuests(
    remote.dailyQuests.date > local.dailyQuests.date ? remote.dailyQuests : local.dailyQuests,
  );

  return {
    version: Math.max(local.version, remote.version),
    character: {
      ...primaryChar,
      stats: mergedStats,
      streakDays: Math.max(primaryChar.streakDays, secondaryChar.streakDays),
      bestStreak: Math.max(primaryChar.bestStreak, secondaryChar.bestStreak),
      lastActiveDate:
        (remote.character.lastActiveDate || '') > (local.character.lastActiveDate || '')
          ? remote.character.lastActiveDate
          : local.character.lastActiveDate,
      activeDates: mergedActiveDates,
      estimatedCefr: primaryChar.estimatedCefr ?? secondaryChar.estimatedCefr,
      unlockedBadges: mergedBadges,
      bossWins: Math.max(local.character.bossWins, remote.character.bossWins),
      sessionsCompleted: Math.max(local.character.sessionsCompleted, remote.character.sessionsCompleted),
      correctAnswers: Math.max(local.character.correctAnswers, remote.character.correctAnswers),
      totalAnswers: Math.max(local.character.totalAnswers, remote.character.totalAnswers),
      webSaves: Math.max(local.character.webSaves, remote.character.webSaves),
      writingCount: Math.max(local.character.writingCount, remote.character.writingCount),
      speakingCount: Math.max(local.character.speakingCount, remote.character.speakingCount),
      listeningCount: Math.max(local.character.listeningCount, remote.character.listeningCount),
      readingCount: Math.max(local.character.readingCount, remote.character.readingCount),
    },
    dailyQuests: daily,
    cards: Array.from(cardMap.values()),
    writings: Array.from(writingMap.values())
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .slice(0, 30),
    library: {
      vocab: Array.from(vocabMap.values()),
      passages: Array.from(passageMap.values()),
      notes: Array.from(noteMap.values()).sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)),
    },
    history: Array.from(historyMap.values())
      .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp))
      .slice(0, 40),
    settings: local.settings,
    placementHistory: Array.from(placementMap.values())
      .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
      .slice(0, 10),
    bossHistory: Array.from(bossMap.values())
      .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
      .slice(0, 15),
  };
}

export async function pullCloudState(userId: string): Promise<CloudPullResult> {
  if (!supabase) throw new Error('Supabase is not configured.');

  const [profRes, cardsRes, writingsRes, libRes] = await Promise.all([
    supabase.from('profiles').select('*').eq('user_id', userId).maybeSingle(),
    supabase.from('srs_cards').select('*').eq('user_id', userId),
    supabase.from('writings').select('*').eq('user_id', userId),
    supabase.from('library_items').select('*').eq('user_id', userId),
  ]);

  if (profRes.error) throw profRes.error;
  if (cardsRes.error) throw cardsRes.error;
  if (writingsRes.error) throw writingsRes.error;
  if (libRes.error) throw libRes.error;

  const base = createInitialState();
  if (!profRes.data) {
    return { hasRemoteProfile: false, state: base };
  }

  const p = profRes.data;
  const vocab: VocabItem[] = [];
  const passages: ReadingPassage[] = [];
  const notes: AppState['library']['notes'] = [];

  for (const row of libRes.data || []) {
    if (row.item_type === 'vocab') vocab.push(row.payload as VocabItem);
    else if (row.item_type === 'passage') passages.push(row.payload as ReadingPassage);
    else if (row.item_type === 'note') notes.push(row.payload as AppState['library']['notes'][number]);
  }

  const remote: AppState = {
    version: 1,
    character: {
      name: typeof p.name === 'string' ? p.name : 'Adventurer',
      classId: (p.class_id || 'scholar') as CharacterClassId,
      totalXp: Number(p.total_xp || 0),
      stats: { ...base.character.stats, ...(p.stats || {}) },
      streakDays: Number(p.streak_days || 0),
      bestStreak: Number(p.best_streak || 0),
      lastActiveDate: p.last_active_date || null,
      activeDates: Array.isArray(p.active_dates) ? p.active_dates : [],
      estimatedCefr: (p.estimated_cefr || null) as CEFRLevel | null,
      unlockedBadges: Array.isArray(p.unlocked_badges) ? p.unlocked_badges : [],
      bossWins: Number(p.boss_wins || 0),
      sessionsCompleted: Number(p.sessions_completed || 0),
      correctAnswers: Number(p.correct_answers || 0),
      totalAnswers: Number(p.total_answers || 0),
      webSaves: Number(p.web_saves || 0),
      writingCount: Number(p.writing_count || 0),
      speakingCount: Number(p.speaking_count || 0),
      listeningCount: Number(p.listening_count || 0),
      readingCount: Number(p.reading_count || 0),
    },
    dailyQuests: ensureDailyQuests(p.daily_quests?.date ? p.daily_quests : base.dailyQuests),
    cards: (cardsRes.data || []).map((c) => ({
      id: c.card_id,
      kind: c.kind,
      skill: c.skill,
      front: c.front,
      back: c.back,
      context: c.context || undefined,
      cefr: c.cefr || undefined,
      easeFactor: Number(c.ease_factor || 2.5),
      interval: Number(c.interval_days || 0),
      repetitions: Number(c.repetitions || 0),
      lapses: Number(c.lapses || 0),
      dueDate: c.due_date,
      createdAt: c.created_at,
      lastReviewedAt: c.last_reviewed_at || undefined,
    })),
    writings: (writingsRes.data || []).map((w) => ({
      id: w.submission_id,
      promptId: w.prompt_id,
      promptTitle: w.prompt_title,
      text: w.text,
      wordCount: Number(w.word_count || 0),
      estimatedScore: Number(w.estimated_score || 0),
      createdAt: w.created_at,
      checkedRubric: Array.isArray(w.checked_rubric) ? w.checked_rubric : [],
    })),
    library: { vocab, passages, notes },
    history: Array.isArray(p.activity_history) ? p.activity_history : [],
    settings: { ...base.settings, ...(p.settings || {}) },
    placementHistory: Array.isArray(p.placement_history) ? p.placement_history : [],
    bossHistory: Array.isArray(p.boss_history) ? p.boss_history : [],
  };

  return { hasRemoteProfile: true, state: remote };
}

export async function pushCloudState(userId: string, state: AppState): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.');

  const c = state.character;
  const profileRow = {
    user_id: userId,
    name: c.name.slice(0, 80),
    class_id: c.classId,
    total_xp: c.totalXp,
    stats: c.stats,
    streak_days: c.streakDays,
    best_streak: c.bestStreak,
    last_active_date: c.lastActiveDate,
    active_dates: c.activeDates,
    estimated_cefr: c.estimatedCefr,
    unlocked_badges: c.unlockedBadges,
    boss_wins: c.bossWins,
    sessions_completed: c.sessionsCompleted,
    correct_answers: c.correctAnswers,
    total_answers: c.totalAnswers,
    web_saves: c.webSaves,
    writing_count: c.writingCount,
    speaking_count: c.speakingCount,
    listening_count: c.listeningCount,
    reading_count: c.readingCount,
    daily_quests: state.dailyQuests,
    placement_history: state.placementHistory,
    boss_history: state.bossHistory,
    activity_history: state.history,
    settings: state.settings,
  };

  const profUpsert = await supabase.from('profiles').upsert(profileRow, { onConflict: 'user_id' });
  if (profUpsert.error) throw profUpsert.error;

  if (state.cards.length > 0) {
    const cardRows = state.cards.map((card) => ({
      user_id: userId,
      card_id: card.id,
      kind: card.kind,
      skill: card.skill,
      front: card.front.slice(0, 1000),
      back: card.back.slice(0, 2000),
      context: card.context ?? null,
      cefr: card.cefr ?? null,
      ease_factor: card.easeFactor,
      interval_days: card.interval,
      repetitions: card.repetitions,
      lapses: card.lapses,
      due_date: card.dueDate,
      created_at: card.createdAt,
      last_reviewed_at: card.lastReviewedAt ?? null,
    }));
    const res = await supabase.from('srs_cards').upsert(cardRows, { onConflict: 'user_id,card_id' });
    if (res.error) throw res.error;
  }

  if (state.writings.length > 0) {
    const writingRows = state.writings.map((w) => ({
      user_id: userId,
      submission_id: w.id,
      prompt_id: w.promptId,
      prompt_title: w.promptTitle,
      text: w.text.slice(0, 20000),
      word_count: w.wordCount,
      estimated_score: w.estimatedScore,
      checked_rubric: w.checkedRubric,
      created_at: w.createdAt,
    }));
    const res = await supabase.from('writings').upsert(writingRows, { onConflict: 'user_id,submission_id' });
    if (res.error) throw res.error;
  }

  const libRows = [
    ...state.library.vocab.map((v) => ({
      user_id: userId,
      item_id: v.id,
      item_type: 'vocab',
      payload: v,
    })),
    ...state.library.passages.map((p) => ({
      user_id: userId,
      item_id: p.id,
      item_type: 'passage',
      payload: p,
    })),
    ...state.library.notes.map((n) => ({
      user_id: userId,
      item_id: n.id,
      item_type: 'note',
      payload: n,
    })),
  ];

  if (libRows.length > 0) {
    const res = await supabase.from('library_items').upsert(libRows, { onConflict: 'user_id,item_id' });
    if (res.error) throw res.error;
  }
}

export async function syncBidirectional(userId: string, local: AppState): Promise<AppState> {
  const remote = await pullCloudState(userId);
  const merged = remote.hasRemoteProfile ? mergeAppStates(local, remote.state) : local;
  await pushCloudState(userId, merged);
  return merged;
}
