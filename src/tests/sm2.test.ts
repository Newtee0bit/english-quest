import { describe, expect, it } from 'vitest';
import { addDays, createSM2Card, isCardDue, previewIntervals, reviewSM2Card, todayIsoDate } from '../lib/sm2';

describe('SM-2 spaced repetition engine', () => {
  const fixedNow = new Date(2026, 11, 26, 12, 0, 0);

  it('creates a card due today with default ease 2.5', () => {
    const card = createSM2Card({
      id: 'c1',
      kind: 'vocab',
      skill: 'vocab',
      front: 'pragmatic',
      back: 'practical and realistic',
      now: fixedNow,
    });
    expect(card.easeFactor).toBe(2.5);
    expect(card.dueDate).toBe(todayIsoDate(fixedNow));
    expect(isCardDue(card, fixedNow)).toBe(true);
  });

  it('advances intervals correctly on repeated Good ratings', () => {
    let card = createSM2Card({
      id: 'c2',
      kind: 'mistake',
      skill: 'grammar',
      front: 'Despite vs Although',
      back: 'Despite + noun phrase',
      now: fixedNow,
    });
    card = reviewSM2Card(card, 3, fixedNow);
    expect(card.interval).toBe(1);
    expect(card.repetitions).toBe(1);
    expect(card.dueDate).toBe(addDays(todayIsoDate(fixedNow), 1));

    card = reviewSM2Card(card, 3, fixedNow);
    expect(card.interval).toBe(6);
    expect(card.repetitions).toBe(2);

    card = reviewSM2Card(card, 3, fixedNow);
    expect(card.interval).toBe(15);
    expect(card.repetitions).toBe(3);
  });

  it('resets repetitions and lowers ease factor on Again', () => {
    let card = createSM2Card({
      id: 'c3',
      kind: 'mistake',
      skill: 'reading',
      front: 'Inference cue',
      back: 'Check implied contrast',
      now: fixedNow,
    });
    card = reviewSM2Card(card, 4, fixedNow);
    const afterAgain = reviewSM2Card(card, 1, fixedNow);
    expect(afterAgain.repetitions).toBe(0);
    expect(afterAgain.lapses).toBe(1);
    expect(afterAgain.easeFactor).toBeLessThan(card.easeFactor);
  });

  it('previews intervals for all four ratings', () => {
    const card = createSM2Card({
      id: 'c4',
      kind: 'vocab',
      skill: 'vocab',
      front: 'resilient',
      back: 'able to recover',
      now: fixedNow,
    });
    const preview = previewIntervals(card, fixedNow);
    expect(preview[1]).toBe('1d');
    expect(preview[3]).toBe('1d');
    expect(preview[4]).toBe('4d');
  });
});
