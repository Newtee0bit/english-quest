import fs from 'node:fs';
import path from 'node:path';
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

const KNOWLEDGE_DIR = path.resolve(process.cwd(), 'data', 'knowledge');

function readPack(fileName: string): unknown {
  const fullPath = path.join(KNOWLEDGE_DIR, fileName);
  return JSON.parse(fs.readFileSync(fullPath, 'utf-8'));
}

describe('Real data/knowledge JSON packs integration', () => {
  it('loads all 7 real knowledge packs with exact expected counts and unique IDs', () => {
    const vocab = normalizeVocabPack(readPack('vocab-pack.json'));
    const grammar = normalizeGrammarPack(readPack('grammar-pack.json'));
    const listening = normalizeListeningPack(readPack('listening-pack.json'));
    const speaking = normalizeSpeakingPack(readPack('speaking-pack.json'));
    const reading = normalizeReadingPack(readPack('reading-pack.json'));
    const writing = normalizeWritingPack(readPack('writing-pack.json'));
    const placement = normalizePlacementPack(readPack('placement-exam.json'));

    // Exact counts matching data/knowledge/index.json
    expect(vocab).toHaveLength(36);
    expect(grammar).toHaveLength(36);
    expect(new Set(grammar.map((g) => g.topic)).size).toBe(12);
    expect(listening).toHaveLength(8);
    expect(listening.reduce((sum, m) => sum + m.questions.length, 0)).toBe(28);
    expect(speaking.filter((s) => s.mode === 'shadowing')).toHaveLength(10);
    expect(speaking.filter((s) => s.mode === 'prompt')).toHaveLength(12);
    expect(reading).toHaveLength(6);
    expect(reading.reduce((sum, p) => sum + p.questions.length, 0)).toBe(30);
    expect(writing).toHaveLength(6);
    expect(placement).toHaveLength(20);

    // Every placement skill represented evenly
    const placementSkills = placement.reduce<Record<string, number>>((acc, item) => {
      acc[item.skill] = (acc[item.skill] ?? 0) + 1;
      return acc;
    }, {});
    expect(placementSkills).toEqual({ grammar: 5, vocab: 5, reading: 5, listening: 5 });

    // Every listening placement item retains its spoken audioScript
    expect(placement.filter((p) => p.skill === 'listening').every((p) => Boolean(p.audioScript))).toBe(true);

    // Unique top-level item IDs across all packs
    const allIds = [
      ...vocab.map((x) => x.id),
      ...grammar.map((x) => x.id),
      ...listening.map((x) => x.id),
      ...speaking.map((x) => x.id),
      ...reading.map((x) => x.id),
      ...writing.map((x) => x.id),
      ...placement.map((x) => x.id),
    ];
    expect(new Set(allIds).size).toBe(allIds.length);
  });
});
