import type { CEFRLevel, WritingPrompt } from '../types/domain';

export const ACADEMIC_WORDS = new Set([
  'moreover', 'furthermore', 'however', 'nevertheless', 'consequently', 'therefore',
  'significant', 'significantly', 'evidence', 'perspective', 'approach', 'beneficial',
  'crucial', 'essential', 'evaluate', 'demonstrate', 'impact', 'sustainable',
  'environment', 'technology', 'innovation', 'education', 'efficiency', 'challenge',
  'solution', 'policy', 'research', 'analysis', 'conclude', 'conclusion', 'indicate',
  'whereas', 'although', 'despite', 'ultimately', 'considerable', 'collaborative',
  'infrastructure', 'productivity', 'reliability', 'framework', 'potential',
  'adaptable', 'transparent', 'prioritize', 'implement', 'strategy', 'comprehensive',
  'advocate', 'mitigate', 'enhance', 'substantial', 'fundamental', 'criterion',
]);

export const DISCOURSE_CONNECTORS = [
  'firstly', 'secondly', 'finally', 'in addition', 'moreover', 'furthermore',
  'however', 'on the other hand', 'nevertheless', 'although', 'whereas',
  'despite', 'for example', 'for instance', 'specifically', 'as a result',
  'consequently', 'therefore', 'thus', 'in conclusion', 'to summarize', 'overall',
  'in contrast', 'meanwhile', 'alternatively',
];

export interface WritingAnalysis {
  wordCount: number;
  sentenceCount: number;
  paragraphCount: number;
  avgWordsPerSentence: number;
  uniqueWordRatio: number;
  readabilityLabel: 'Accessible' | 'Balanced' | 'Dense' | 'Too Short';
  foundConnectors: string[];
  foundAcademicWords: string[];
  foundTargetVocab: string[];
  grammarNotes: string[];
  estimatedScore: number;
  estimatedCefr: CEFRLevel;
}

function tokenizeWords(text: string): string[] {
  return (text.toLowerCase().match(/[a-z']+/g) || []).filter(Boolean);
}

export function analyzeWriting(text: string, prompt?: WritingPrompt): WritingAnalysis {
  const trimmed = text.trim();
  const words = tokenizeWords(trimmed);
  const wordCount = words.length;
  const paragraphs = trimmed ? trimmed.split(/\n\s*\n/).filter((p) => p.trim().length > 0) : [];
  const paragraphCount = paragraphs.length;
  const sentences = trimmed
    ? trimmed
        .split(/[.!?]+/)
        .map((s) => s.trim())
        .filter((s) => s.length > 2)
    : [];
  const sentenceCount = Math.max(trimmed ? 1 : 0, sentences.length);
  const avgWordsPerSentence = sentenceCount ? Number((wordCount / sentenceCount).toFixed(1)) : 0;
  const uniqueWords = new Set(words);
  const uniqueWordRatio = wordCount ? Math.round((uniqueWords.size / wordCount) * 100) : 0;

  const lowerText = trimmed.toLowerCase();
  const foundConnectors = DISCOURSE_CONNECTORS.filter((c) => {
    const escaped = c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`\\b${escaped}\\b`, 'i').test(lowerText);
  });

  const foundAcademicWords = Array.from(uniqueWords).filter((w) => ACADEMIC_WORDS.has(w)).sort();
  const foundTargetVocab = (prompt?.targetVocab || []).filter((v) =>
    new RegExp(`\\b${v.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i').test(lowerText),
  );

  const grammarNotes: string[] = [];
  if (/\bi\b/.test(trimmed)) {
    grammarNotes.push('Capitalize the pronoun "I".');
  }
  if (/[a-z],[a-z]/i.test(trimmed)) {
    grammarNotes.push('Add a space after commas for clean punctuation.');
  }
  if (wordCount >= 40 && paragraphCount < 2) {
    grammarNotes.push('Split into 2-4 paragraphs (introduction, body, conclusion).');
  }
  if (avgWordsPerSentence > 28) {
    grammarNotes.push('Some sentences run long (>28 words avg); consider splitting for clarity.');
  }
  if (wordCount >= 50 && foundConnectors.length === 0) {
    grammarNotes.push('Add linking words like "however", "for example", or "consequently".');
  }

  let readabilityLabel: WritingAnalysis['readabilityLabel'] = 'Too Short';
  if (wordCount >= 20) {
    if (avgWordsPerSentence <= 13) readabilityLabel = 'Accessible';
    else if (avgWordsPerSentence <= 22) readabilityLabel = 'Balanced';
    else readabilityLabel = 'Dense';
  }

  const minW = prompt?.minWords ?? 80;
  const maxW = prompt?.maxWords ?? 250;
  let lengthScore = 0;
  if (wordCount >= minW && wordCount <= maxW * 1.15) lengthScore = 30;
  else if (wordCount >= minW * 0.7) lengthScore = 20;
  else if (wordCount > 10) lengthScore = Math.round((wordCount / minW) * 18);

  const structureScore =
    Math.min(12, paragraphCount * 4) +
    (avgWordsPerSentence >= 10 && avgWordsPerSentence <= 24 ? 10 : avgWordsPerSentence > 0 ? 5 : 0);
  const cohesionScore = Math.min(20, foundConnectors.length * 5);
  const vocabScore =
    Math.min(18, foundAcademicWords.length * 3 + foundTargetVocab.length * 4) +
    (uniqueWordRatio >= 55 && wordCount >= 40 ? 10 : wordCount >= 20 ? 5 : 0);

  const estimatedScore = Math.min(
    100,
    Math.max(0, Math.round(lengthScore + structureScore + cohesionScore + vocabScore)),
  );

  const estimatedCefr: CEFRLevel =
    estimatedScore >= 82 ? 'C1' : estimatedScore >= 64 ? 'B2' : estimatedScore >= 42 ? 'B1' : 'A2';

  return {
    wordCount,
    sentenceCount,
    paragraphCount,
    avgWordsPerSentence,
    uniqueWordRatio,
    readabilityLabel,
    foundConnectors,
    foundAcademicWords,
    foundTargetVocab,
    grammarNotes,
    estimatedScore,
    estimatedCefr,
  };
}
