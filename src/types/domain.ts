export type CEFRLevel = 'A2' | 'B1' | 'B2' | 'C1';

export type SkillKey =
  | 'listening'
  | 'speaking'
  | 'reading'
  | 'writing'
  | 'grammar'
  | 'vocab';

export type CharacterClassId = 'scholar' | 'orator' | 'explorer' | 'chronicler';

export type RouteId =
  | 'home'
  | 'listening'
  | 'speaking'
  | 'reading'
  | 'writing'
  | 'practice'
  | 'assessment'
  | 'vault'
  | 'library'
  | 'character';

export interface VocabItem {
  id: string;
  word: string;
  pos: string;
  phonetic?: string;
  cefr: CEFRLevel;
  definition: string;
  example: string;
  synonyms?: string[];
  antonyms?: string[];
  collocations?: string[];
  category?: string;
  thaiHint?: string;
  examTip?: string;
  source?: 'local' | 'seed' | 'web' | 'user';
}

export interface QuizOption {
  label: string;
  text: string;
  explanation?: string;
}

export interface GrammarItem {
  id: string;
  topic: string;
  cefr: CEFRLevel;
  rule: string;
  example: string;
  question: string;
  options: QuizOption[];
  correctIndex: number;
  explanation: string;
  source?: 'local' | 'seed' | 'user';
}

export interface ListeningQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  evidenceQuote?: string;
}

export interface ListeningItem {
  id: string;
  title: string;
  cefr: CEFRLevel;
  accent: 'en-US' | 'en-GB' | 'en-AU';
  context: string;
  durationSec: number;
  targetSpeed?: number;
  replayLimitExam?: number;
  transcript: string;
  keyVocab?: string[];
  questions: ListeningQuestion[];
  source?: 'local' | 'seed' | 'user';
}

export interface SpeakingPrompt {
  id: string;
  title: string;
  mode: 'shadowing' | 'prompt';
  cefr: CEFRLevel;
  durationSec: number;
  prompt: string;
  modelText: string;
  targetKeywords: string[];
  rubric: string[];
  tips?: string;
  source?: 'local' | 'seed' | 'user';
}

export interface ReadingQuestion {
  id: string;
  question: string;
  type: 'main-idea' | 'detail' | 'inference' | 'vocab';
  options: string[];
  correctIndex: number;
  optionExplanations: string[];
}

export interface ReadingPassage {
  id: string;
  title: string;
  cefr: CEFRLevel;
  recommendedMinutes: number;
  category: string;
  text: string;
  targetVocab: { word: string; definition: string; example?: string }[];
  questions: ReadingQuestion[];
  source?: 'local' | 'seed' | 'web' | 'user';
}

export interface WritingPrompt {
  id: string;
  title: string;
  taskType: 'email' | 'opinion' | 'summary' | 'report';
  cefr: CEFRLevel;
  recommendedMinutes: number;
  minWords: number;
  maxWords: number;
  prompt: string;
  guidingPoints: string[];
  targetConnectors: string[];
  targetVocab: string[];
  sampleOutline: string[];
  rubric: string[];
  modelResponse?: string;
  source?: 'local' | 'seed' | 'user';
}

export interface PlacementQuestion {
  id: string;
  skill: SkillKey;
  cefr: CEFRLevel;
  prompt: string;
  passage?: string;
  audioScript?: string;
  targetSpeed?: number;
  options: string[];
  correctIndex: number;
  explanation: string;
  source?: 'local' | 'seed';
}

export interface PackSummaryEntry {
  count: number;
  subCountLabel?: string;
  fromLocalFile: boolean;
  fileName?: string;
}

export interface KnowledgeBundle {
  vocab: VocabItem[];
  grammar: GrammarItem[];
  listening: ListeningItem[];
  speaking: SpeakingPrompt[];
  reading: ReadingPassage[];
  writing: WritingPrompt[];
  placement: PlacementQuestion[];
  loadedFiles: string[];
  sourceSummary: Record<
    'vocab' | 'grammar' | 'listening' | 'speaking' | 'reading' | 'writing' | 'placement',
    PackSummaryEntry
  >;
}

export interface CharacterProfile {
  name: string;
  classId: CharacterClassId;
  totalXp: number;
  stats: Record<SkillKey, number>;
  streakDays: number;
  bestStreak: number;
  lastActiveDate: string | null;
  activeDates: string[];
  estimatedCefr: CEFRLevel | null;
  unlockedBadges: string[];
  bossWins: number;
  sessionsCompleted: number;
  correctAnswers: number;
  totalAnswers: number;
  webSaves: number;
  writingCount: number;
  speakingCount: number;
  listeningCount: number;
  readingCount: number;
}

export interface DailyQuest {
  id: string;
  title: string;
  description: string;
  skill: SkillKey | 'any';
  target: number;
  progress: number;
  xpReward: number;
  claimed: boolean;
}

export interface DailyQuestState {
  date: string;
  quests: DailyQuest[];
}

export interface SM2Card {
  id: string;
  kind: 'vocab' | 'mistake';
  skill: SkillKey;
  front: string;
  back: string;
  context?: string;
  cefr?: CEFRLevel;
  easeFactor: number;
  interval: number;
  repetitions: number;
  lapses: number;
  dueDate: string;
  createdAt: string;
  lastReviewedAt?: string;
}

export interface WritingSubmission {
  id: string;
  promptId: string;
  promptTitle: string;
  text: string;
  wordCount: number;
  estimatedScore: number;
  createdAt: string;
  checkedRubric: number[];
}

export interface PersonalLibrary {
  vocab: VocabItem[];
  passages: ReadingPassage[];
  notes: { id: string; title: string; content: string; tag: string; createdAt: string }[];
}

export interface ActivityEvent {
  id: string;
  skill: SkillKey | 'boss' | 'placement' | 'quest';
  label: string;
  xp: number;
  timestamp: string;
}

export interface AppSettings {
  theme: 'light' | 'dark';
  soundEnabled: boolean;
  preferredAccent: 'en-US' | 'en-GB' | 'en-AU';
  preferredSpeed: number;
}

export interface AppState {
  version: number;
  character: CharacterProfile;
  dailyQuests: DailyQuestState;
  cards: SM2Card[];
  writings: WritingSubmission[];
  library: PersonalLibrary;
  history: ActivityEvent[];
  settings: AppSettings;
  placementHistory: {
    date: string;
    cefr: CEFRLevel;
    scorePct: number;
    bySkill: Partial<Record<SkillKey, number>>;
  }[];
  bossHistory: {
    date: string;
    bossName: string;
    victory: boolean;
    scorePct: number;
    xpEarned: number;
  }[];
}

export interface LevelUpEvent {
  oldLevel: number;
  newLevel: number;
  newTitle: string;
  newBadges: string[];
}
