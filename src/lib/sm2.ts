import type { SM2Card, SkillKey, CEFRLevel } from '../types/domain';

export type ReviewRating = 1 | 2 | 3 | 4; // 1=Again, 2=Hard, 3=Good, 4=Easy

export function todayIsoDate(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + days);
  return todayIsoDate(dt);
}

export function createSM2Card(params: {
  id: string;
  kind: 'vocab' | 'mistake';
  skill: SkillKey;
  front: string;
  back: string;
  context?: string;
  cefr?: CEFRLevel;
  now?: Date;
}): SM2Card {
  const today = todayIsoDate(params.now);
  return {
    id: params.id,
    kind: params.kind,
    skill: params.skill,
    front: params.front,
    back: params.back,
    context: params.context,
    cefr: params.cefr,
    easeFactor: 2.5,
    interval: 0,
    repetitions: 0,
    lapses: 0,
    dueDate: today,
    createdAt: new Date(params.now ?? Date.now()).toISOString(),
  };
}

/**
 * Pure SM-2 spaced repetition scheduler with 4-button UX (Again/Hard/Good/Easy).
 */
export function reviewSM2Card(card: SM2Card, rating: ReviewRating, now = new Date()): SM2Card {
  const today = todayIsoDate(now);
  let { easeFactor, interval, repetitions, lapses } = card;

  if (rating === 1) {
    repetitions = 0;
    interval = 1;
    lapses += 1;
    easeFactor = Math.max(1.3, Number((easeFactor - 0.2).toFixed(2)));
  } else if (rating === 2) {
    if (repetitions === 0) {
      interval = 1;
      repetitions = 1;
    } else {
      interval = Math.max(1, Math.round(interval * 1.2));
    }
    easeFactor = Math.max(1.3, Number((easeFactor - 0.15).toFixed(2)));
  } else if (rating === 3) {
    if (repetitions === 0) {
      interval = 1;
    } else if (repetitions === 1) {
      interval = 6;
    } else {
      interval = Math.max(1, Math.round(interval * easeFactor));
    }
    repetitions += 1;
  } else {
    if (repetitions === 0) {
      interval = 4;
    } else if (repetitions === 1) {
      interval = 10;
    } else {
      interval = Math.max(1, Math.round(interval * easeFactor * 1.3));
    }
    repetitions += 1;
    easeFactor = Math.min(3.2, Number((easeFactor + 0.15).toFixed(2)));
  }

  return {
    ...card,
    easeFactor,
    interval,
    repetitions,
    lapses,
    dueDate: addDays(today, interval),
    lastReviewedAt: now.toISOString(),
  };
}

export function isCardDue(card: SM2Card, now = new Date()): boolean {
  return card.dueDate <= todayIsoDate(now);
}

export function previewIntervals(card: SM2Card, now = new Date()): Record<ReviewRating, string> {
  const fmt = (days: number) => (days === 1 ? '1d' : `${days}d`);
  return {
    1: fmt(reviewSM2Card(card, 1, now).interval),
    2: fmt(reviewSM2Card(card, 2, now).interval),
    3: fmt(reviewSM2Card(card, 3, now).interval),
    4: fmt(reviewSM2Card(card, 4, now).interval),
  };
}
