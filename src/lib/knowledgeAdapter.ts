import type {
  CEFRLevel,
  GrammarItem,
  KnowledgeBundle,
  ListeningItem,
  PlacementQuestion,
  ReadingPassage,
  SkillKey,
  SpeakingPrompt,
  VocabItem,
  WritingPrompt,
} from '../types/domain';
import {
  SEED_GRAMMAR,
  SEED_LISTENING,
  SEED_PLACEMENT,
  SEED_READING,
  SEED_SPEAKING,
  SEED_VOCAB,
  SEED_WRITING,
} from '../data/fallbackSeeds';

type RawObj = Record<string, unknown>;

function str(v: unknown, fallback = ''): string {
  return typeof v === 'string' && v.trim() ? v.trim() : fallback;
}

function arr(v: unknown): unknown[] {
  return Array.isArray(v) ? v : [];
}

function asCefr(v: unknown, fallback: CEFRLevel = 'B1'): CEFRLevel {
  const s = str(v).toUpperCase();
  if (s.includes('C1') || s.includes('C2')) return 'C1';
  if (s.includes('B2')) return 'B2';
  if (s.includes('A2') || s.includes('A1')) return 'A2';
  if (s.includes('B1')) return 'B1';
  return fallback;
}

function asSkill(v: unknown, fallback: SkillKey = 'grammar'): SkillKey {
  const s = str(v).toLowerCase();
  if (s.includes('listen')) return 'listening';
  if (s.includes('speak')) return 'speaking';
  if (s.includes('read')) return 'reading';
  if (s.includes('writ')) return 'writing';
  if (s.includes('vocab')) return 'vocab';
  if (s.includes('gram')) return 'grammar';
  return fallback;
}

function extractArray(payload: unknown, candidateKeys: string[]): RawObj[] {
  if (Array.isArray(payload)) {
    return payload.filter((x): x is RawObj => typeof x === 'object' && x !== null);
  }
  if (payload && typeof payload === 'object') {
    const obj = payload as RawObj;
    for (const k of candidateKeys) {
      if (Array.isArray(obj[k])) {
        return (obj[k] as unknown[]).filter((x): x is RawObj => typeof x === 'object' && x !== null);
      }
    }
    for (const val of Object.values(obj)) {
      if (Array.isArray(val) && val.length > 0 && typeof val[0] === 'object' && val[0] !== null) {
        return val.filter((x): x is RawObj => typeof x === 'object' && x !== null);
      }
    }
  }
  return [];
}

function resolveCorrectIndex(raw: RawObj, optionsLen: number): number {
  const idx = raw.correctIndex ?? raw.correct_index ?? raw.answerIndex ?? raw.answer_index;
  if (typeof idx === 'number' && idx >= 0 && idx < optionsLen) return idx;
  const ans = raw.correctAnswer ?? raw.correct_answer ?? raw.answer;
  if (typeof ans === 'number' && ans >= 0 && ans < optionsLen) return ans;
  if (typeof ans === 'string') {
    const letter = ans.trim().toUpperCase();
    if (['A', 'B', 'C', 'D'].includes(letter)) {
      const li = letter.charCodeAt(0) - 65;
      if (li < optionsLen) return li;
    }
    const opts = arr(raw.options).map((o) => (typeof o === 'string' ? o : str((o as RawObj)?.text)));
    const matchIdx = opts.findIndex((o) => o.toLowerCase() === ans.trim().toLowerCase());
    if (matchIdx >= 0) return matchIdx;
  }
  return 0;
}

function flattenConnectors(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.map((c) => str(c)).filter(Boolean);
  }
  if (raw && typeof raw === 'object') {
    const out: string[] = [];
    for (const val of Object.values(raw as RawObj)) {
      if (Array.isArray(val)) {
        for (const entry of val) {
          const s = str(entry);
          if (s) out.push(s);
        }
      }
    }
    return Array.from(new Set(out));
  }
  return [];
}

export function normalizeVocabPack(payload: unknown): VocabItem[] {
  return extractArray(payload, ['items', 'vocab', 'words', 'entries'])
    .map((r, i): VocabItem | null => {
      const word = str(r.word ?? r.term ?? r.headword);
      if (!word) return null;
      return {
        id: str(r.id, `local-v-${i + 1}`),
        word,
        pos: str(r.pos ?? r.partOfSpeech ?? r.part_of_speech, 'word'),
        phonetic: str(r.phonetic ?? r.ipa) || undefined,
        cefr: asCefr(r.cefr ?? r.level),
        definition: str(r.definition ?? r.meaning ?? r.enDefinition, 'Key English vocabulary item.'),
        example: str(r.example ?? r.exampleSentence ?? r.sentence, `Try using "${word}" in a sentence today.`),
        synonyms: arr(r.synonyms).map((s) => str(s)).filter(Boolean),
        antonyms: arr(r.antonyms).map((s) => str(s)).filter(Boolean),
        collocations: arr(r.collocations).map((s) => str(s)).filter(Boolean),
        category: str(r.category ?? r.topic, 'Core'),
        thaiHint: str(r.thaiHint ?? r.thai_meaning ?? r.thai) || undefined,
        examTip: str(r.examTip) || undefined,
        source: 'local',
      };
    })
    .filter((x): x is VocabItem => x !== null);
}

export function normalizeGrammarPack(payload: unknown): GrammarItem[] {
  const obj = payload && typeof payload === 'object' && !Array.isArray(payload) ? (payload as RawObj) : null;
  if (obj && Array.isArray(obj.topics)) {
    const out: GrammarItem[] = [];
    for (const rawTopic of obj.topics) {
      if (!rawTopic || typeof rawTopic !== 'object') continue;
      const t = rawTopic as RawObj;
      const topicTitle = str(t.title ?? t.topic, 'Grammar Focus');
      const topicCefr = asCefr(t.cefr ?? t.level);
      const coreRule = str(t.coreRule ?? t.rule ?? t.summary, 'Apply standard grammatical agreement.');
      const formula = str(t.formula);
      const combinedRule = formula ? `${coreRule} (${formula})` : coreRule;
      const examples = arr(t.examples).map((e) => str(e)).filter(Boolean);
      const practiceItems = extractArray(t.practiceItems, ['practiceItems']);

      practiceItems.forEach((p, pi) => {
        const question = str(p.prompt ?? p.question);
        const rawOpts = arr(p.options ?? p.choices);
        const optExpl = arr(p.optionExplanations ?? p.distractorRationales).map((e) => str(e));
        const options = rawOpts.map((o, idx) => ({
          label: String.fromCharCode(65 + idx),
          text: typeof o === 'string' ? o : str((o as RawObj)?.text, `Option ${idx + 1}`),
          explanation: optExpl[idx] || undefined,
        }));
        if (!question || options.length < 2) return;
        const correctIndex = resolveCorrectIndex(p, options.length);
        out.push({
          id: str(p.id, `${str(t.id, 'grm')}-q${pi + 1}`),
          topic: topicTitle,
          cefr: asCefr(p.cefr ?? topicCefr, topicCefr),
          rule: combinedRule,
          example: examples[0] || '',
          question,
          options,
          correctIndex,
          explanation: str(p.explanation ?? p.rationale, optExpl[correctIndex] || coreRule),
          source: 'local',
        });
      });
    }
    if (out.length > 0) return out;
  }

  return extractArray(payload, ['items', 'grammar', 'questions', 'rules', 'drills'])
    .map((r, i): GrammarItem | null => {
      const rawOptions = arr(r.options ?? r.choices);
      const optExpl = arr(r.optionExplanations ?? r.distractorRationales).map((e) => str(e));
      const options = rawOptions.map((o, idx) => {
        if (typeof o === 'string') {
          return {
            label: String.fromCharCode(65 + idx),
            text: o,
            explanation: optExpl[idx] || undefined,
          };
        }
        const oo = (o || {}) as RawObj;
        return {
          label: str(oo.label, String.fromCharCode(65 + idx)),
          text: str(oo.text ?? oo.option ?? oo.value, `Option ${idx + 1}`),
          explanation: str(oo.explanation ?? oo.rationale) || optExpl[idx] || undefined,
        };
      });
      const question = str(r.question ?? r.prompt ?? r.quiz);
      if (!question || options.length < 2) return null;
      const correctIndex = resolveCorrectIndex(r, options.length);
      return {
        id: str(r.id, `local-g-${i + 1}`),
        topic: str(r.topic ?? r.title ?? r.name, 'Grammar Focus'),
        cefr: asCefr(r.cefr ?? r.level),
        rule: str(r.rule ?? r.coreRule ?? r.summary ?? r.formula, 'Apply standard grammatical agreement and structure.'),
        example: str(r.example ?? r.exampleSentence, ''),
        question,
        options,
        correctIndex,
        explanation: str(r.explanation ?? r.rationale, optExpl[correctIndex] || 'Review the rule above for this pattern.'),
        source: 'local',
      };
    })
    .filter((x): x is GrammarItem => x !== null);
}

export function normalizeListeningPack(payload: unknown): ListeningItem[] {
  return extractArray(payload, ['modules', 'items', 'listening', 'tracks', 'scripts', 'lessons'])
    .map((r, i): ListeningItem | null => {
      const segments = arr(r.segments)
        .map((s) => (s && typeof s === 'object' ? str((s as RawObj).text) : ''))
        .filter(Boolean);
      const transcript = str(r.fullTranscript ?? r.transcript ?? r.script ?? r.text ?? r.audioText, segments.join(' '));
      const questions = extractArray(r.questions, ['questions']).map((q, qi) => {
        const opts = arr(q.options ?? q.choices).map((o) => (typeof o === 'string' ? o : str((o as RawObj)?.text)));
        return {
          id: str(q.id, `local-l-${i + 1}-q${qi + 1}`),
          question: str(q.prompt ?? q.question, 'What is the main point of the audio?'),
          options: opts.length >= 2 ? opts : ['Option A', 'Option B'],
          correctIndex: resolveCorrectIndex(q, Math.max(2, opts.length)),
          explanation: str(q.explanation ?? q.rationale, 'Re-read the transcript segment to verify.'),
          evidenceQuote: str(q.evidenceQuote) || undefined,
        };
      });
      if (!transcript || questions.length === 0) return null;
      const accentRaw = str(r.recommendedAccent ?? r.accent, 'en-US');
      const accent: ListeningItem['accent'] =
        accentRaw.includes('GB') || accentRaw.toLowerCase().includes('uk')
          ? 'en-GB'
          : accentRaw.includes('AU')
            ? 'en-AU'
            : 'en-US';
      return {
        id: str(r.id, `local-l-${i + 1}`),
        title: str(r.title ?? r.topic, `Listening Track ${i + 1}`),
        cefr: asCefr(r.cefr ?? r.level),
        accent,
        context: str(r.context ?? r.description ?? r.scenario, 'Spoken English comprehension clip.'),
        durationSec: typeof r.durationSec === 'number' ? r.durationSec : 45,
        targetSpeed: typeof r.targetSpeed === 'number' ? r.targetSpeed : undefined,
        replayLimitExam: typeof r.replayLimitExam === 'number' ? r.replayLimitExam : 2,
        transcript,
        keyVocab: arr(r.keyVocabulary ?? r.keyVocab ?? r.vocab ?? r.keywords)
          .map((v) => str(v))
          .filter(Boolean),
        questions,
        source: 'local',
      };
    })
    .filter((x): x is ListeningItem => x !== null);
}

export function normalizeSpeakingPack(payload: unknown): SpeakingPrompt[] {
  const obj = payload && typeof payload === 'object' && !Array.isArray(payload) ? (payload as RawObj) : null;
  if (obj && (Array.isArray(obj.shadowingDrills) || Array.isArray(obj.examPrompts))) {
    const out: SpeakingPrompt[] = [];
    extractArray(obj.shadowingDrills, ['shadowingDrills']).forEach((r, i) => {
      const modelText = str(r.script ?? r.modelText ?? r.text);
      if (!modelText) return;
      const focus = str(r.focusSkill, 'Natural rhythm and stress');
      const ipa = str(r.ipaFocus);
      out.push({
        id: str(r.id, `shd-${i + 1}`),
        title: str(r.title, `Shadowing Drill ${i + 1}`),
        mode: 'shadowing',
        cefr: asCefr(r.cefr ?? r.level),
        durationSec: typeof r.durationSec === 'number' ? r.durationSec : 30,
        prompt: ipa ? `Focus: ${focus} · IPA: ${ipa}` : `Focus: ${focus}`,
        modelText,
        targetKeywords: arr(r.targetKeywords ?? r.keywords).map((k) => str(k)).filter(Boolean),
        rubric: [
          `Applied target focus: ${focus}`,
          'Matched natural stress and pause points of the model audio',
          'Pronounced final consonants and linked words cleanly',
        ],
        tips: str(r.coachingTip ?? r.tips) || undefined,
        source: 'local',
      });
    });

    extractArray(obj.examPrompts, ['examPrompts']).forEach((r, i) => {
      const prompt = str(r.prompt ?? r.question);
      if (!prompt) return;
      const part = str(r.part, 'Prompt').toUpperCase();
      const topic = str(r.topic, `Task ${i + 1}`);
      const samples = r.sampleResponses && typeof r.sampleResponses === 'object' ? (r.sampleResponses as RawObj) : {};
      const modelText = str(samples.b2 ?? samples.c1 ?? r.modelText, prompt);
      const bullets = arr(r.bulletPoints).map((b) => str(b)).filter(Boolean);
      out.push({
        id: str(r.id, `spk-${i + 1}`),
        title: `${part}: ${topic}`,
        mode: 'prompt',
        cefr: asCefr(r.cefr ?? r.level),
        durationSec: typeof r.speakTimeSec === 'number' ? r.speakTimeSec : 60,
        prompt,
        modelText,
        targetKeywords: arr(r.targetKeywords ?? r.keywords).map((k) => str(k)).filter(Boolean),
        rubric: arr(r.rubricCriteria ?? r.rubric).map((x) => str(x)).filter(Boolean),
        tips: bullets.length > 0 ? bullets.join(' · ') : str(r.tips) || undefined,
        source: 'local',
      });
    });

    if (out.length > 0) return out;
  }

  return extractArray(payload, ['items', 'speaking', 'prompts', 'drills'])
    .map((r, i): SpeakingPrompt | null => {
      const prompt = str(r.prompt ?? r.task ?? r.instruction ?? r.question);
      const modelText = str(r.modelText ?? r.model_text ?? r.sampleAnswer ?? r.script ?? r.sentence, prompt);
      if (!prompt && !modelText) return null;
      const modeRaw = str(r.mode ?? r.type, 'prompt').toLowerCase();
      return {
        id: str(r.id, `local-s-${i + 1}`),
        title: str(r.title ?? r.topic, `Speaking Drill ${i + 1}`),
        mode: modeRaw.includes('shadow') ? 'shadowing' : 'prompt',
        cefr: asCefr(r.cefr ?? r.level),
        durationSec: typeof r.durationSec === 'number' ? r.durationSec : modeRaw.includes('shadow') ? 30 : 60,
        prompt: prompt || 'Repeat the model response clearly with natural stress.',
        modelText,
        targetKeywords: arr(r.targetKeywords ?? r.keywords ?? r.keyPhrases).map((k) => str(k)).filter(Boolean),
        rubric: arr(r.rubric ?? r.checklist).map((x) => str(x)).filter(Boolean),
        tips: str(r.tips ?? r.tip) || undefined,
        source: 'local',
      };
    })
    .filter((x): x is SpeakingPrompt => x !== null);
}

export function normalizeReadingPack(payload: unknown): ReadingPassage[] {
  return extractArray(payload, ['passages', 'items', 'reading', 'articles'])
    .map((r, i): ReadingPassage | null => {
      const paragraphs = arr(r.paragraphs).map((p) => str(p)).filter(Boolean);
      const text = paragraphs.length > 0 ? paragraphs.join('\n\n') : str(r.text ?? r.passage ?? r.content ?? r.body);
      if (!text) return null;

      const rawVocab = arr(r.vocabHighlights ?? r.targetVocab ?? r.vocab ?? r.vocabulary);
      const targetVocab = rawVocab
        .map((v) => {
          if (typeof v === 'string') return { word: v, definition: 'Key term from this passage.' };
          const vo = (v || {}) as RawObj;
          const ipa = str(vo.ipa);
          const def = str(vo.contextMeaning ?? vo.definition ?? vo.meaning, 'Key term from this passage.');
          return {
            word: str(vo.word ?? vo.term),
            definition: ipa ? `${ipa} — ${def}` : def,
            example: str(vo.example) || undefined,
          };
        })
        .filter((v) => v.word);

      const questions = extractArray(r.questions, ['questions'])
        .map((q, qi) => {
          const opts = arr(q.options ?? q.choices).map((o) => (typeof o === 'string' ? o : str((o as RawObj)?.text)));
          const optExpl = arr(q.distractorRationales ?? q.optionExplanations ?? q.explanations).map((e) => str(e));
          const fallbackExpl = str(q.explanation ?? q.rationale, 'Check the relevant paragraph carefully.');
          const paddedExpl = opts.map((_, oi) => optExpl[oi] || fallbackExpl);
          const typeRaw = str(q.type, 'detail').toLowerCase();
          const type: 'main-idea' | 'detail' | 'inference' | 'vocab' = typeRaw.includes('main')
            ? 'main-idea'
            : typeRaw.includes('infer')
              ? 'inference'
              : typeRaw.includes('vocab')
                ? 'vocab'
                : 'detail';
          return {
            id: str(q.id, `local-r-${i + 1}-q${qi + 1}`),
            question: str(q.prompt ?? q.question),
            type,
            options: opts.length >= 2 ? opts : ['Option A', 'Option B'],
            correctIndex: resolveCorrectIndex(q, Math.max(2, opts.length)),
            optionExplanations: paddedExpl.length ? paddedExpl : [fallbackExpl, fallbackExpl],
          };
        })
        .filter((q) => q.question);

      if (questions.length === 0) return null;
      const recMinutes =
        typeof r.recommendedTimeSec === 'number'
          ? Math.max(1, Math.round(r.recommendedTimeSec / 60))
          : typeof r.recommendedMinutes === 'number'
            ? r.recommendedMinutes
            : 4;

      return {
        id: str(r.id, `local-r-${i + 1}`),
        title: str(r.title, `Reading Passage ${i + 1}`),
        cefr: asCefr(r.cefr ?? r.level),
        recommendedMinutes: recMinutes,
        category: str(r.topic ?? r.category, 'General'),
        text,
        targetVocab,
        questions,
        source: 'local',
      };
    })
    .filter((x): x is ReadingPassage => x !== null);
}

export function normalizeWritingPack(payload: unknown): WritingPrompt[] {
  return extractArray(payload, ['tasks', 'items', 'writing', 'prompts'])
    .map((r, i): WritingPrompt | null => {
      const prompt = str(r.prompt ?? r.instruction ?? r.task);
      if (!prompt) return null;
      const typeRaw = str(r.taskType ?? r.type, 'opinion').toLowerCase();
      const taskType: WritingPrompt['taskType'] = typeRaw.includes('email')
        ? 'email'
        : typeRaw.includes('report') || typeRaw.includes('data')
          ? 'report'
          : typeRaw.includes('summary')
            ? 'summary'
            : 'opinion';

      const wc = r.wordCountTarget && typeof r.wordCountTarget === 'object' ? (r.wordCountTarget as RawObj) : null;
      const minWords = typeof wc?.min === 'number' ? wc.min : typeof r.minWords === 'number' ? r.minWords : 100;
      const maxWords = typeof wc?.max === 'number' ? wc.max : typeof r.maxWords === 'number' ? r.maxWords : 220;

      const scenario = r.scenarioData && typeof r.scenarioData === 'object' ? (r.scenarioData as RawObj) : null;
      const guidingPoints = arr(scenario?.constraints ?? r.guidingPoints ?? r.guidelines ?? r.points)
        .map((p) => str(p))
        .filter(Boolean);

      const sampleOutline = arr(r.structureTemplate ?? r.sampleOutline ?? r.outline)
        .map((o) => {
          if (typeof o === 'string') return o;
          const oo = (o || {}) as RawObj;
          const sec = str(oo.section);
          const goal = str(oo.goal);
          return sec && goal ? `${sec}: ${goal}` : sec || goal;
        })
        .filter(Boolean);

      const rubric = arr(r.rubricChecklist ?? r.rubric ?? r.checklist)
        .map((x) => {
          if (typeof x === 'string') return x;
          const xo = (x || {}) as RawObj;
          return str(xo.criterion ?? xo.label ?? xo.text);
        })
        .filter(Boolean);

      const targetConnectors = flattenConnectors(r.usefulConnectors ?? r.targetConnectors ?? r.connectors);

      return {
        id: str(r.id, `local-w-${i + 1}`),
        title: str(r.title, `Writing Task ${i + 1}`),
        taskType,
        cefr: asCefr(r.cefr ?? r.level),
        recommendedMinutes:
          typeof r.recommendedTimeMin === 'number'
            ? r.recommendedTimeMin
            : typeof r.recommendedMinutes === 'number'
              ? r.recommendedMinutes
              : 15,
        minWords,
        maxWords,
        prompt,
        guidingPoints,
        targetConnectors,
        targetVocab: arr(r.targetVocab ?? r.vocab ?? r.keywords).map((v) => str(v)).filter(Boolean),
        sampleOutline,
        rubric,
        modelResponse: str(r.modelResponse) || undefined,
        source: 'local',
      };
    })
    .filter((x): x is WritingPrompt => x !== null);
}

export function normalizePlacementPack(payload: unknown): PlacementQuestion[] {
  return extractArray(payload, ['items', 'questions', 'placement', 'exam', 'mock'])
    .map((r, i): PlacementQuestion | null => {
      const prompt = str(r.prompt ?? r.question);
      const options = arr(r.options ?? r.choices).map((o) => (typeof o === 'string' ? o : str((o as RawObj)?.text)));
      if (!prompt || options.length < 2) return null;
      return {
        id: str(r.id, `local-p-${i + 1}`),
        skill: asSkill(r.skill ?? r.section),
        cefr: asCefr(r.cefr ?? r.level),
        prompt,
        passage: str(r.contextText ?? r.passage ?? r.context) || undefined,
        audioScript: str(r.audioScript) || undefined,
        targetSpeed: typeof r.targetSpeed === 'number' ? r.targetSpeed : undefined,
        options,
        correctIndex: resolveCorrectIndex(r, options.length),
        explanation: str(r.explanation ?? r.rationale, 'Review the grammar or vocabulary cue in the prompt.'),
        source: 'local',
      };
    })
    .filter((x): x is PlacementQuestion => x !== null);
}

export function createSeedKnowledgeBundle(): KnowledgeBundle {
  return {
    vocab: SEED_VOCAB,
    grammar: SEED_GRAMMAR,
    listening: SEED_LISTENING,
    speaking: SEED_SPEAKING,
    reading: SEED_READING,
    writing: SEED_WRITING,
    placement: SEED_PLACEMENT,
    loadedFiles: [],
    sourceSummary: {
      vocab: { count: SEED_VOCAB.length, fromLocalFile: false },
      grammar: { count: SEED_GRAMMAR.length, fromLocalFile: false },
      listening: { count: SEED_LISTENING.length, fromLocalFile: false },
      speaking: { count: SEED_SPEAKING.length, fromLocalFile: false },
      reading: { count: SEED_READING.length, fromLocalFile: false },
      writing: { count: SEED_WRITING.length, fromLocalFile: false },
      placement: { count: SEED_PLACEMENT.length, fromLocalFile: false },
    },
  };
}

async function fetchJsonSafe(url: string): Promise<unknown | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function loadLocalKnowledgeBundle(): Promise<KnowledgeBundle> {
  const bundle = createSeedKnowledgeBundle();
  const manifest = (await fetchJsonSafe('/knowledge/manifest.json')) as { files?: string[] } | null;
  const files = Array.isArray(manifest?.files) ? manifest!.files : [];
  if (files.length === 0) return bundle;

  bundle.loadedFiles = files;

  const findFile = (keyword: string) => files.find((f) => f.toLowerCase().includes(keyword));
  const tasks: Promise<void>[] = [];

  const vocabFile = findFile('vocab');
  if (vocabFile) {
    tasks.push(
      fetchJsonSafe(`/knowledge/${encodeURIComponent(vocabFile)}`).then((data) => {
        const items = data ? normalizeVocabPack(data) : [];
        if (items.length > 0) {
          bundle.vocab = items;
          bundle.sourceSummary.vocab = { count: items.length, fromLocalFile: true, fileName: vocabFile };
        }
      }),
    );
  }

  const grammarFile = findFile('grammar');
  if (grammarFile) {
    tasks.push(
      fetchJsonSafe(`/knowledge/${encodeURIComponent(grammarFile)}`).then((data) => {
        const items = data ? normalizeGrammarPack(data) : [];
        if (items.length > 0) {
          const topicCount = new Set(items.map((g) => g.topic)).size;
          bundle.grammar = items;
          bundle.sourceSummary.grammar = {
            count: items.length,
            subCountLabel: `${topicCount} topics`,
            fromLocalFile: true,
            fileName: grammarFile,
          };
        }
      }),
    );
  }

  const listeningFile = findFile('listening');
  if (listeningFile) {
    tasks.push(
      fetchJsonSafe(`/knowledge/${encodeURIComponent(listeningFile)}`).then((data) => {
        const items = data ? normalizeListeningPack(data) : [];
        if (items.length > 0) {
          const qCount = items.reduce((sum, m) => sum + m.questions.length, 0);
          bundle.listening = items;
          bundle.sourceSummary.listening = {
            count: items.length,
            subCountLabel: `${qCount} questions`,
            fromLocalFile: true,
            fileName: listeningFile,
          };
        }
      }),
    );
  }

  const speakingFile = findFile('speaking');
  if (speakingFile) {
    tasks.push(
      fetchJsonSafe(`/knowledge/${encodeURIComponent(speakingFile)}`).then((data) => {
        const items = data ? normalizeSpeakingPack(data) : [];
        if (items.length > 0) {
          const shdCount = items.filter((s) => s.mode === 'shadowing').length;
          const prmCount = items.length - shdCount;
          bundle.speaking = items;
          bundle.sourceSummary.speaking = {
            count: items.length,
            subCountLabel: `${shdCount} shadow · ${prmCount} prompts`,
            fromLocalFile: true,
            fileName: speakingFile,
          };
        }
      }),
    );
  }

  const readingFile = findFile('reading');
  if (readingFile) {
    tasks.push(
      fetchJsonSafe(`/knowledge/${encodeURIComponent(readingFile)}`).then((data) => {
        const items = data ? normalizeReadingPack(data) : [];
        if (items.length > 0) {
          const qCount = items.reduce((sum, p) => sum + p.questions.length, 0);
          bundle.reading = items;
          bundle.sourceSummary.reading = {
            count: items.length,
            subCountLabel: `${qCount} questions`,
            fromLocalFile: true,
            fileName: readingFile,
          };
        }
      }),
    );
  }

  const writingFile = findFile('writing');
  if (writingFile) {
    tasks.push(
      fetchJsonSafe(`/knowledge/${encodeURIComponent(writingFile)}`).then((data) => {
        const items = data ? normalizeWritingPack(data) : [];
        if (items.length > 0) {
          bundle.writing = items;
          bundle.sourceSummary.writing = { count: items.length, fromLocalFile: true, fileName: writingFile };
        }
      }),
    );
  }

  const placementFile = findFile('placement') || findFile('exam');
  if (placementFile) {
    tasks.push(
      fetchJsonSafe(`/knowledge/${encodeURIComponent(placementFile)}`).then((data) => {
        const items = data ? normalizePlacementPack(data) : [];
        if (items.length > 0) {
          bundle.placement = items;
          bundle.sourceSummary.placement = { count: items.length, fromLocalFile: true, fileName: placementFile };
        }
      }),
    );
  }

  await Promise.all(tasks);
  return bundle;
}
