import type { ReadingPassage, VocabItem } from '../types/domain';

export interface TatoebaExample {
  id: number;
  text: string;
  license?: string;
  owner?: string;
}

export interface DictionaryLookupResult {
  word: string;
  phonetic?: string;
  audioUrl?: string;
  meanings: {
    partOfSpeech: string;
    definition: string;
    example?: string;
    synonyms: string[];
  }[];
  tatoebaExamples: TatoebaExample[];
  relatedWords: string[];
  datamuseStatus: 'ok' | 'skipped-key-required' | 'unavailable';
  sourceUrl: string;
}

export interface SimpleWikiSummary {
  title: string;
  extract: string;
  description?: string;
  sourceWiki: 'simple.wikipedia.org' | 'en.wikipedia.org';
  url: string;
}

// Datamuse transitions to mandatory API keys starting 2027-02-01.
const DATAMUSE_KEYLESS_CUTOFF = Date.parse('2027-02-01T00:00:00Z');

async function fetchWithTimeout(url: string, timeoutMs = 8000): Promise<Response> {
  const controller = new AbortController();
  const id = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal, credentials: 'omit' });
  } finally {
    window.clearTimeout(id);
  }
}

/**
 * Look up a word using keyless CORS-enabled Free Dictionary API + Tatoeba v1 sentences.
 * Datamuse is treated as optional/non-blocking and automatically disabled on/after 2027-02-01.
 */
export async function lookupEnglishWord(
  rawWord: string,
  options?: { nowMs?: number },
): Promise<DictionaryLookupResult> {
  const word = rawWord.trim().toLowerCase();
  if (!word) {
    throw new Error('Please enter an English word or phrase.');
  }

  const nowMs = options?.nowMs ?? Date.now();
  const allowDatamuse = nowMs < DATAMUSE_KEYLESS_CUTOFF;

  const dictUrl = `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`;
  const tatoebaUrl = `https://api.tatoeba.org/v1/sentences?lang=eng&q=${encodeURIComponent(word)}&sort=relevance`;
  const datamuseUrl = `https://api.datamuse.com/words?ml=${encodeURIComponent(word)}&max=8`;

  const [dictRes, tatRes, dmRes] = await Promise.allSettled([
    fetchWithTimeout(dictUrl),
    fetchWithTimeout(tatoebaUrl),
    allowDatamuse ? fetchWithTimeout(datamuseUrl, 5000) : Promise.reject(new Error('skipped')),
  ]);

  let tatoebaExamples: TatoebaExample[] = [];
  if (tatRes.status === 'fulfilled' && tatRes.value.ok) {
    try {
      const tatJson = (await tatRes.value.json()) as {
        data?: Array<{
          id?: number;
          text?: string;
          license?: string;
          owner?: string;
          is_unapproved?: boolean;
        }>;
      };
      const rows = (tatJson.data || []).filter((r) => r.text && typeof r.id === 'number');
      const approved = rows.filter((r) => !r.is_unapproved);
      const pool = approved.length > 0 ? approved : rows;
      tatoebaExamples = pool.slice(0, 4).map((r) => ({
        id: r.id!,
        text: r.text!,
        license: r.license,
        owner: r.owner,
      }));
    } catch {
      tatoebaExamples = [];
    }
  }

  let relatedWords: string[] = [];
  let datamuseStatus: DictionaryLookupResult['datamuseStatus'] = allowDatamuse
    ? 'unavailable'
    : 'skipped-key-required';
  if (allowDatamuse && dmRes.status === 'fulfilled' && dmRes.value.ok) {
    try {
      const dmData = (await dmRes.value.json()) as { word?: string }[];
      relatedWords = dmData.map((d) => d.word).filter((w): w is string => Boolean(w));
      datamuseStatus = 'ok';
    } catch {
      datamuseStatus = 'unavailable';
    }
  }

  if (dictRes.status === 'fulfilled' && dictRes.value.ok) {
    const data = (await dictRes.value.json()) as Array<{
      word: string;
      phonetic?: string;
      phonetics?: Array<{ text?: string; audio?: string }>;
      meanings?: Array<{
        partOfSpeech?: string;
        definitions?: Array<{ definition?: string; example?: string; synonyms?: string[] }>;
        synonyms?: string[];
      }>;
    }>;
    const entry = data[0];
    const phonetic = entry.phonetic || entry.phonetics?.find((p) => p.text)?.text;
    const audioUrl = entry.phonetics?.find((p) => p.audio && p.audio.startsWith('https://'))?.audio;
    const meanings = (entry.meanings || []).slice(0, 4).map((m) => {
      const def = m.definitions?.[0];
      return {
        partOfSpeech: m.partOfSpeech || 'word',
        definition: def?.definition || 'No definition returned.',
        example: def?.example,
        synonyms: Array.from(new Set([...(m.synonyms || []), ...(def?.synonyms || [])])).slice(0, 6),
      };
    });
    return {
      word: entry.word || word,
      phonetic,
      audioUrl,
      meanings,
      tatoebaExamples,
      relatedWords,
      datamuseStatus,
      sourceUrl: dictUrl,
    };
  }

  if (tatoebaExamples.length > 0) {
    return {
      word,
      meanings: [
        {
          partOfSpeech: 'phrase',
          definition: `No exact Free Dictionary entry found for "${word}", but Tatoeba returned verified example sentences below.`,
          example: tatoebaExamples[0].text,
          synonyms: relatedWords.slice(0, 5),
        },
      ],
      tatoebaExamples,
      relatedWords,
      datamuseStatus,
      sourceUrl: tatoebaUrl,
    };
  }

  if (relatedWords.length > 0) {
    return {
      word,
      meanings: [
        {
          partOfSpeech: 'phrase',
          definition: `No exact dictionary entry found. Related terms: ${relatedWords.slice(0, 5).join(', ')}.`,
          synonyms: relatedWords.slice(0, 5),
        },
      ],
      tatoebaExamples: [],
      relatedWords,
      datamuseStatus,
      sourceUrl: datamuseUrl,
    };
  }

  throw new Error(
    `Could not find "${word}". Check spelling or confirm your internet connection is active.`,
  );
}

async function searchAndFetchWiki(
  host: 'simple.wikipedia.org' | 'en.wikipedia.org',
  topic: string,
): Promise<SimpleWikiSummary | null> {
  const searchUrl = `https://${host}/w/rest.php/v1/search/page?q=${encodeURIComponent(topic)}&limit=1`;
  const searchRes = await fetchWithTimeout(searchUrl);
  if (!searchRes.ok) return null;
  const searchData = (await searchRes.json()) as {
    pages?: Array<{ title?: string; description?: string; key?: string }>;
  };
  const top = searchData.pages?.[0];
  if (!top?.title) return null;

  const extractUrl = `https://${host}/w/api.php?action=query&prop=extracts&exintro=1&explaintext=1&titles=${encodeURIComponent(top.title)}&format=json&formatversion=2&origin=*`;
  const extractRes = await fetchWithTimeout(extractUrl);
  if (!extractRes.ok) return null;
  const extractData = (await extractRes.json()) as {
    error?: { info?: string };
    query?: { pages?: Array<{ title?: string; extract?: string }> };
  };
  if (extractData.error) return null;
  const page = extractData.query?.pages?.[0];
  if (!page?.extract || page.extract.trim().length < 40) return null;

  const slug = encodeURIComponent((top.key || top.title).replace(/\s+/g, '_'));
  return {
    title: page.title || top.title,
    extract: page.extract.trim(),
    description: top.description,
    sourceWiki: host,
    url: `https://${host}/wiki/${slug}`,
  };
}

/**
 * Fetch a concise reading passage using Wikimedia REST search + Action API plain-text extract.
 * Tries Simple English Wikipedia first, then English Wikipedia as a fallback.
 */
export async function lookupSimpleReading(rawTopic: string): Promise<SimpleWikiSummary> {
  const topic = rawTopic.trim();
  if (!topic) {
    throw new Error('Please enter a topic to fetch a reading passage.');
  }

  const simple = await searchAndFetchWiki('simple.wikipedia.org', topic).catch(() => null);
  if (simple) return simple;

  const en = await searchAndFetchWiki('en.wikipedia.org', topic).catch(() => null);
  if (en) return en;

  throw new Error(`No Wikimedia reading article found for "${topic}". Try a broader topic name.`);
}

export function dictResultToVocabItem(result: DictionaryLookupResult): VocabItem {
  const primary = result.meanings[0];
  const bestExample =
    primary?.example ||
    result.tatoebaExamples[0]?.text ||
    `Practice using "${result.word}" in your next writing draft.`;
  return {
    id: `web-v-${result.word.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now()}`,
    word: result.word,
    pos: primary?.partOfSpeech || 'word',
    phonetic: result.phonetic,
    cefr: 'B2',
    definition: primary?.definition || 'Saved from Free Dictionary API.',
    example: bestExample,
    synonyms: Array.from(new Set([...(primary?.synonyms || []), ...result.relatedWords])).slice(0, 6),
    category: 'Web Discovery',
    source: 'web',
  };
}

export function wikiSummaryToReadingPassage(summary: SimpleWikiSummary): ReadingPassage {
  const words = Array.from(
    new Set(
      (summary.extract.match(/\b[A-Za-z]{7,}\b/g) || []).filter(
        (w) => !['because', 'through', 'between', 'however', 'without', 'another'].includes(w.toLowerCase()),
      ),
    ),
  ).slice(0, 5);

  return {
    id: `web-r-${summary.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now()}`,
    title: summary.title,
    cefr: summary.sourceWiki === 'simple.wikipedia.org' ? 'B1' : 'B2',
    recommendedMinutes: 3,
    category: `${summary.description || 'Web Article'} (${summary.sourceWiki})`,
    text: summary.extract,
    targetVocab: words.map((w) => ({
      word: w,
      definition: `Key term from "${summary.title}". Look it up in the dictionary tab for full meaning.`,
    })),
    questions: [
      {
        id: `web-rq-${Date.now()}`,
        question: 'What is the primary subject of this passage?',
        type: 'main-idea',
        options: [
          summary.title,
          'An unrelated historical event',
          'A fictional dialogue',
          'A cooking recipe',
        ],
        correctIndex: 0,
        optionExplanations: [
          `Correct! This Wikimedia summary introduces ${summary.title}.`,
          'The excerpt focuses directly on the requested topic.',
          'This is an informational summary, not fiction.',
          'No recipe instructions appear in this text.',
        ],
      },
    ],
    source: 'web',
  };
}
