import { describe, expect, it } from 'vitest';
import { analyzeWriting } from '../lib/writingAnalyzer';
import { evaluateSpeechTranscript } from '../lib/speechScore';

describe('Writing and Speaking analyzers', () => {
  it('detects connectors, academic words, paragraphs, and style hints', () => {
    const sample = `Technology offers significant advantages for modern education. For example, adaptive tools provide immediate feedback and sustainable practice routines.

However, students must also mitigate over-reliance on automated answers. Therefore, combining independent analysis with collaborative feedback produces the most beneficial outcome.`;

    const result = analyzeWriting(sample);
    expect(result.paragraphCount).toBe(2);
    expect(result.foundConnectors).toEqual(expect.arrayContaining(['for example', 'however', 'therefore']));
    expect(result.foundAcademicWords).toEqual(expect.arrayContaining(['significant', 'sustainable', 'mitigate', 'beneficial']));
    expect(result.estimatedScore).toBeGreaterThanOrEqual(45);
  });

  it('scores speaking transcript keyword coverage and penalizes fillers', () => {
    const result = evaluateSpeechTranscript({
      transcript: 'We decided to prioritize reliability over speed because fixing a broken release costs time.',
      targetKeywords: ['prioritize', 'reliability', 'speed', 'broken release'],
      modelText: 'We decided to prioritize reliability over speed because fixing a broken release costs far more time.',
      elapsedSeconds: 8,
    });
    expect(result.keywordCoveragePct).toBe(100);
    expect(result.fillerWords.length).toBe(0);
    expect(result.overallScore).toBeGreaterThanOrEqual(80);
  });
});
