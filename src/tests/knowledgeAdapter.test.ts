import { describe, expect, it } from 'vitest';
import {
  normalizeGrammarPack,
  normalizeListeningPack,
  normalizePlacementPack,
  normalizeReadingPack,
  normalizeSpeakingPack,
  normalizeVocabPack,
  normalizeWritingPack,
} from '../lib/knowledgeAdapter';

describe('Local knowledge pack adapter', () => {
  it('normalizes flexible vocab JSON schemas', () => {
    const items = normalizeVocabPack({
      entries: [{ term: 'concise', level: 'B2', meaning: 'Brief and clear.', part_of_speech: 'adj' }],
    });
    expect(items).toHaveLength(1);
    expect(items[0].word).toBe('concise');
    expect(items[0].cefr).toBe('B2');
    expect(items[0].source).toBe('local');
  });

  it('normalizes grammar items with letter answers', () => {
    const items = normalizeGrammarPack({
      items: [
        {
          topic: 'Conditionals',
          level: 'B2',
          question: 'If he _____ harder, he would have passed.',
          choices: ['studied', 'had studied', 'studies'],
          correctAnswer: 'B',
        },
      ],
    });
    expect(items).toHaveLength(1);
    expect(items[0].correctIndex).toBe(1);
  });

  it('normalizes listening, speaking, reading, writing, and placement packs', () => {
    expect(
      normalizeListeningPack({
        tracks: [
          {
            title: 'Briefing',
            script: 'The train departs at nine.',
            questions: [{ prompt: 'When does it depart?', options: ['8', '9'], answer: 1 }],
          },
        ],
      }),
    ).toHaveLength(1);

    expect(
      normalizeSpeakingPack({
        drills: [{ title: 'Shadow 1', mode: 'shadowing', model_text: 'Keep practicing daily.' }],
      }),
    ).toHaveLength(1);

    expect(
      normalizeReadingPack({
        passages: [
          {
            title: 'Focus',
            body: 'Short passage text.',
            targetVocab: ['Focus'],
            questions: [{ question: 'Topic?', options: ['Focus', 'Sleep'], correctIndex: 0 }],
          },
        ],
      }),
    ).toHaveLength(1);

    expect(
      normalizeWritingPack({
        tasks: [{ title: 'Email', type: 'email', task: 'Write a polite email.' }],
      }),
    ).toHaveLength(1);

    expect(
      normalizePlacementPack({
        exam: [{ skill: 'vocab', cefr: 'C1', question: 'Pick fit', options: ['a', 'b'], correctIndex: 1 }],
      }),
    ).toHaveLength(1);
  });
});
