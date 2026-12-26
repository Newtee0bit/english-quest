import { describe, expect, it } from 'vitest';
import {
  advanceDailyQuests,
  applyClassXpBonus,
  buildDailyQuests,
  createInitialCharacter,
  estimateCefrFromScore,
  getLevelInfo,
  updateStreak,
} from '../lib/rpg';

describe('RPG progression system', () => {
  it('computes levels and titles accurately', () => {
    expect(getLevelInfo(0).level).toBe(1);
    expect(getLevelInfo(0).title).toBe('Apprentice');
    expect(getLevelInfo(100).level).toBe(2);
    expect(getLevelInfo(265).level).toBe(3);
    expect(getLevelInfo(265).title).toBe('Wayfarer');
  });

  it('applies +15% class bonus to matching skills', () => {
    expect(applyClassXpBonus('scholar', 'reading', 100)).toBe(115);
    expect(applyClassXpBonus('scholar', 'speaking', 100)).toBe(100);
    expect(applyClassXpBonus('orator', 'speaking', 100)).toBe(115);
    expect(applyClassXpBonus('chronicler', 'writing', 100)).toBe(115);
    expect(applyClassXpBonus('explorer', 'vocab', 100)).toBe(115);
  });

  it('increments streak on consecutive days and resets after a gap', () => {
    const day1 = new Date(2026, 11, 20, 10, 0, 0);
    const day2 = new Date(2026, 11, 21, 10, 0, 0);
    const day4 = new Date(2026, 11, 23, 10, 0, 0);

    let char = createInitialCharacter('Hero');
    char = updateStreak(char, day1);
    expect(char.streakDays).toBe(1);
    char = updateStreak(char, day2);
    expect(char.streakDays).toBe(2);
    expect(char.bestStreak).toBe(2);
    char = updateStreak(char, day4);
    expect(char.streakDays).toBe(1);
    expect(char.bestStreak).toBe(2);
  });

  it('advances daily quests for matching skills', () => {
    let daily = buildDailyQuests('2026-12-26');
    daily = advanceDailyQuests(daily, 'writing', 1);
    const proof = daily.quests.find((q) => q.id === 'q-reading-or-writing');
    expect(proof?.progress).toBe(1);
    daily = advanceDailyQuests(daily, 'grammar', 2);
    const vault = daily.quests.find((q) => q.id === 'q-vocab-review');
    expect(vault?.progress).toBe(2);
  });

  it('maps placement score percentages to CEFR tiers', () => {
    expect(estimateCefrFromScore(35)).toBe('A2');
    expect(estimateCefrFromScore(50)).toBe('B1');
    expect(estimateCefrFromScore(72)).toBe('B2');
    expect(estimateCefrFromScore(90)).toBe('C1');
  });
});
