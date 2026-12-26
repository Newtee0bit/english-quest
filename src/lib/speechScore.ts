export interface SpeechScoreResult {
  wordCount: number;
  wpm: number;
  matchedKeywords: string[];
  missingKeywords: string[];
  keywordCoveragePct: number;
  similarityPct: number;
  fillerWords: string[];
  overallScore: number;
}

const FILLERS = new Set(['um', 'uh', 'er', 'ah', 'like', 'basically', 'literally']);

function cleanWords(text: string): string[] {
  return (text.toLowerCase().match(/[a-z']+/g) || []).filter(Boolean);
}

export function evaluateSpeechTranscript(params: {
  transcript: string;
  targetKeywords: string[];
  modelText?: string;
  elapsedSeconds: number;
}): SpeechScoreResult {
  const words = cleanWords(params.transcript);
  const wordCount = words.length;
  const elapsed = Math.max(1, params.elapsedSeconds);
  const wpm = Math.round((wordCount / elapsed) * 60);

  const normalizedTranscript = ` ${words.join(' ')} `;
  const matchedKeywords: string[] = [];
  const missingKeywords: string[] = [];

  for (const kw of params.targetKeywords) {
    const kwClean = cleanWords(kw).join(' ');
    if (kwClean && (normalizedTranscript.includes(` ${kwClean} `) || normalizedTranscript.includes(kwClean))) {
      matchedKeywords.push(kw);
    } else {
      missingKeywords.push(kw);
    }
  }

  const keywordCoveragePct = params.targetKeywords.length
    ? Math.round((matchedKeywords.length / params.targetKeywords.length) * 100)
    : 100;

  let similarityPct = 0;
  if (params.modelText) {
    const modelWords = cleanWords(params.modelText);
    const modelSet = new Set(modelWords);
    const userSet = new Set(words);
    if (modelSet.size > 0) {
      let overlap = 0;
      for (const w of modelSet) {
        if (userSet.has(w)) overlap += 1;
      }
      similarityPct = Math.round((overlap / modelSet.size) * 100);
    }
  } else {
    similarityPct = Math.min(100, Math.round((wordCount / 35) * 100));
  }

  const fillerWords = words.filter((w) => FILLERS.has(w));
  const paceBonus = wpm >= 95 && wpm <= 165 ? 100 : wpm >= 60 ? 75 : wordCount > 0 ? 50 : 0;
  const fillerPenalty = Math.min(20, fillerWords.length * 4);

  const overallScore = Math.max(
    0,
    Math.min(
      100,
      Math.round(keywordCoveragePct * 0.45 + similarityPct * 0.35 + paceBonus * 0.2 - fillerPenalty),
    ),
  );

  return {
    wordCount,
    wpm,
    matchedKeywords,
    missingKeywords,
    keywordCoveragePct,
    similarityPct,
    fillerWords,
    overallScore,
  };
}
