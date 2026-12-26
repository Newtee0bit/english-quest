import { useRef, useState } from 'react';
import {
  BookmarkPlus,
  BookOpen,
  Download,
  Globe,
  HardDrive,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import { useGame } from '../context/GameContext';
import {
  dictResultToVocabItem,
  lookupEnglishWord,
  lookupSimpleReading,
  wikiSummaryToReadingPassage,
  type DictionaryLookupResult,
  type SimpleWikiSummary,
} from '../lib/webLookup';
import { exportStateAsJson, parseImportedState } from '../lib/storage';

export function LibraryPage() {
  const {
    state,
    knowledge,
    knowledgeLoading,
    refreshKnowledge,
    saveWebVocab,
    saveWebPassage,
    deletePersonalVocab,
    savePersonalNote,
    importState,
  } = useGame();

  const [wordQuery, setWordQuery] = useState('');
  const [dictResult, setDictResult] = useState<DictionaryLookupResult | null>(null);
  const [dictError, setDictError] = useState<string | null>(null);
  const [dictLoading, setDictLoading] = useState(false);

  const [topicQuery, setTopicQuery] = useState('');
  const [wikiResult, setWikiResult] = useState<SimpleWikiSummary | null>(null);
  const [wikiError, setWikiError] = useState<string | null>(null);
  const [wikiLoading, setWikiLoading] = useState(false);

  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [backupStatus, setBackupStatus] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleWordSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setDictLoading(true);
    setDictError(null);
    setDictResult(null);
    try {
      const res = await lookupEnglishWord(wordQuery);
      setDictResult(res);
    } catch (err) {
      setDictError(err instanceof Error ? err.message : 'Lookup failed.');
    } finally {
      setDictLoading(false);
    }
  };

  const handleWikiSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setWikiLoading(true);
    setWikiError(null);
    setWikiResult(null);
    try {
      const res = await lookupSimpleReading(topicQuery);
      setWikiResult(res);
    } catch (err) {
      setWikiError(err instanceof Error ? err.message : 'Article lookup failed.');
    } finally {
      setWikiLoading(false);
    }
  };

  const handleExport = () => {
    const blob = new Blob([exportStateAsJson(state)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `english-quest-library-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupStatus('Exported full local library and progress JSON.');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseImportedState(text);
    if (!parsed) {
      setBackupStatus('Invalid backup file format.');
      return;
    }
    importState(parsed);
    setBackupStatus(`Imported progress & library from ${file.name}.`);
    e.target.value = '';
  };

  return (
    <div className="animate-fade-up space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="text-xs font-bold tracking-widest uppercase" style={{ color: 'var(--accent-teal)' }}>
            Local + Web Knowledge
          </span>
          <h1 className="font-display text-3xl font-bold">Library & Find More Knowledge</h1>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            Inspect local offline knowledge packs, fetch fresh definitions or reading articles from free no-key APIs, and save everything locally.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button onClick={handleExport} className="guild-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs">
            <Download className="h-3.5 w-3.5" /> Export JSON
          </button>
          <button onClick={() => fileRef.current?.click()} className="guild-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs">
            <Upload className="h-3.5 w-3.5" /> Import JSON
          </button>
          <input ref={fileRef} type="file" accept=".json,application/json" onChange={handleImportFile} className="hidden" />
        </div>
      </div>

      {backupStatus && (
        <div className="rounded-xl px-4 py-2 text-xs font-semibold" style={{ background: 'var(--accent-sage-soft)', color: 'var(--accent-sage)' }}>
          {backupStatus}
        </div>
      )}

      {/* Web Lookup Cards */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Dictionary + Datamuse */}
        <section className="guild-card-brass p-5">
          <div className="flex items-center gap-2">
            <Globe className="h-5 w-5" style={{ color: 'var(--accent-teal)' }} />
            <h2 className="font-display text-lg font-bold">Find Word or Expression</h2>
          </div>
          <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
            Powered by Free Dictionary API + Tatoeba v1 examples (optional Datamuse related words until 2027-02-01).
          </p>
          <form onSubmit={handleWordSearch} className="mt-3 flex gap-2">
            <input
              value={wordQuery}
              onChange={(e) => setWordQuery(e.target.value)}
              placeholder="e.g., pragmatic, resilience, nuanced..."
              className="flex-1 rounded-xl border px-3 py-2 text-sm"
              style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            />
            <button disabled={dictLoading} className="guild-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs">
              <Search className="h-3.5 w-3.5" /> {dictLoading ? 'Searching...' : 'Lookup'}
            </button>
          </form>

          {dictError && (
            <div className="mt-3 rounded-xl p-3 text-xs" style={{ background: 'var(--accent-crimson-soft)', color: 'var(--accent-crimson)' }}>
              {dictError}
            </div>
          )}

          {dictResult && (
            <div className="mt-4 space-y-3 rounded-xl p-4" style={{ background: 'var(--bg-surface-muted)' }}>
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-display text-xl font-bold">{dictResult.word}</span>
                  {dictResult.phonetic && (
                    <span className="font-mono-num ml-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                      {dictResult.phonetic}
                    </span>
                  )}
                </div>
                {dictResult.audioUrl && (
                  <button
                    onClick={() => new Audio(dictResult.audioUrl).play().catch(() => {})}
                    className="guild-btn-secondary inline-flex items-center gap-1 px-2.5 py-1 text-xs"
                  >
                    <Volume2 className="h-3.5 w-3.5" /> Audio
                  </button>
                )}
              </div>

              {dictResult.meanings.map((m, i) => (
                <div key={i} className="text-xs">
                  <span className="font-bold uppercase" style={{ color: 'var(--accent-teal)' }}>{m.partOfSpeech}: </span>
                  <span>{m.definition}</span>
                  {m.example && <div className="mt-0.5 italic" style={{ color: 'var(--text-secondary)' }}>“{m.example}”</div>}
                </div>
              ))}

              {dictResult.tatoebaExamples.length > 0 && (
                <div className="space-y-1.5 border-t pt-2.5 text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="font-bold uppercase" style={{ color: 'var(--accent-sage)' }}>
                    Example Sentences (Tatoeba)
                  </div>
                  {dictResult.tatoebaExamples.map((ex) => (
                    <div key={ex.id} className="rounded-lg px-2.5 py-1.5" style={{ background: 'var(--bg-surface)' }}>
                      <div>“{ex.text}”</div>
                      <div className="mt-0.5 text-[10px]" style={{ color: 'var(--text-muted)' }}>
                        #{ex.id}
                        {ex.owner ? ` · ${ex.owner}` : ''}
                        {ex.license ? ` · ${ex.license}` : ''}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {dictResult.relatedWords.length > 0 && (
                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  {dictResult.relatedWords.map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => setWordQuery(w)}
                      className="rounded-full px-2 py-0.5 font-medium"
                      style={{ background: 'var(--bg-surface)' }}
                    >
                      {w}
                    </button>
                  ))}
                </div>
              )}

              {dictResult.datamuseStatus === 'skipped-key-required' && (
                <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Datamuse related words disabled (provider requires an API key starting 2027-02-01).
                </div>
              )}

              <button
                onClick={() => saveWebVocab(dictResultToVocabItem(dictResult))}
                className="guild-btn-primary inline-flex w-full items-center justify-center gap-1.5 py-2 text-xs"
              >
                <BookmarkPlus className="h-4 w-4" /> Save to Local Library & SM-2 Vault (+18 EXP)
              </button>
            </div>
          )}
        </section>

        {/* Simple Wikipedia Passage */}
        <section className="guild-card p-5">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5" style={{ color: 'var(--accent-sage)' }} />
            <h2 className="font-display text-lg font-bold">Fetch Reading Passage</h2>
          </div>
          <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
            Searches Simple English Wikipedia (with English Wikipedia fallback) via Wikimedia REST API (no API key).
          </p>
          <form onSubmit={handleWikiSearch} className="mt-3 flex gap-2">
            <input
              value={topicQuery}
              onChange={(e) => setTopicQuery(e.target.value)}
              placeholder="e.g., Renewable energy, Neural network, Coffee..."
              className="flex-1 rounded-xl border px-3 py-2 text-sm"
              style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            />
            <button disabled={wikiLoading} className="guild-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs">
              <Search className="h-3.5 w-3.5" /> {wikiLoading ? 'Fetching...' : 'Fetch'}
            </button>
          </form>

          {wikiError && (
            <div className="mt-3 rounded-xl p-3 text-xs" style={{ background: 'var(--accent-crimson-soft)', color: 'var(--accent-crimson)' }}>
              {wikiError}
            </div>
          )}

          {wikiResult && (
            <div className="mt-4 space-y-3 rounded-xl p-4" style={{ background: 'var(--bg-surface-muted)' }}>
              <div className="font-display text-lg font-bold">{wikiResult.title}</div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {wikiResult.extract}
              </p>
              <button
                onClick={() => saveWebPassage(wikiSummaryToReadingPassage(wikiResult))}
                className="guild-btn-primary inline-flex w-full items-center justify-center gap-1.5 py-2 text-xs"
              >
                <BookmarkPlus className="h-4 w-4" /> Save to Reading Studio (+20 EXP)
              </button>
            </div>
          )}
        </section>
      </div>

      {/* Offline Pack Inventory */}
      <section className="guild-card p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <HardDrive className="h-5 w-5" style={{ color: 'var(--accent-brass)' }} />
            <h2 className="font-display text-lg font-bold">Local Knowledge Packs</h2>
          </div>
          <button
            onClick={refreshKnowledge}
            disabled={knowledgeLoading}
            className="guild-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${knowledgeLoading ? 'animate-spin' : ''}`} /> Rescan data/knowledge
          </button>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {Object.entries(knowledge.sourceSummary).map(([key, info]) => (
            <div key={key} className="rounded-xl p-3 text-xs" style={{ background: 'var(--bg-surface-muted)' }}>
              <div className="font-bold capitalize">{key}</div>
              <div className="font-mono-num mt-0.5 text-base font-bold">{info.count} items</div>
              {info.subCountLabel && (
                <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                  {info.subCountLabel}
                </div>
              )}
              <div className="mt-0.5 text-[11px]" style={{ color: info.fromLocalFile ? 'var(--accent-sage)' : 'var(--text-muted)' }}>
                {info.fromLocalFile ? info.fileName : 'Built-in fallback seed'}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Personal Saved Vocab & Notes */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="guild-card p-5">
          <h2 className="font-display text-lg font-bold">Saved Web Vocabulary ({state.library.vocab.length})</h2>
          {state.library.vocab.length === 0 ? (
            <p className="mt-2 text-xs" style={{ color: 'var(--text-muted)' }}>
              Search a word above and save it here for offline flashcards and SM-2 review.
            </p>
          ) : (
            <div className="mt-3 space-y-2">
              {state.library.vocab.map((v) => (
                <div key={v.id} className="flex items-start justify-between gap-2 rounded-xl p-3 text-xs" style={{ background: 'var(--bg-surface-muted)' }}>
                  <div>
                    <div className="font-bold">{v.word} <span className="font-normal opacity-75">({v.pos})</span></div>
                    <div style={{ color: 'var(--text-secondary)' }}>{v.definition}</div>
                  </div>
                  <button onClick={() => deletePersonalVocab(v.id)} aria-label={`Delete ${v.word}`} style={{ color: 'var(--text-muted)' }}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="guild-card p-5">
          <h2 className="font-display text-lg font-bold">Personal Study Notes ({state.library.notes.length})</h2>
          <div className="mt-3 space-y-2">
            <input
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              placeholder="Note title (e.g., Collocations for IELTS Task 2)"
              className="w-full rounded-xl border px-3 py-2 text-xs"
              style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            />
            <textarea
              rows={2}
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              placeholder="Write a quick rule, idiom, or example..."
              className="w-full rounded-xl border px-3 py-2 text-xs"
              style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            />
            <button
              onClick={() => {
                if (!noteTitle.trim() || !noteContent.trim()) return;
                savePersonalNote({ title: noteTitle.trim(), content: noteContent.trim(), tag: 'Note' });
                setNoteTitle('');
                setNoteContent('');
              }}
              className="guild-btn-secondary px-3 py-1.5 text-xs"
            >
              Save Note
            </button>
          </div>
          {state.library.notes.length > 0 && (
            <div className="mt-3 space-y-2">
              {state.library.notes.map((n) => (
                <div key={n.id} className="rounded-xl p-3 text-xs" style={{ background: 'var(--bg-surface-muted)' }}>
                  <div className="font-bold">{n.title}</div>
                  <div className="mt-0.5" style={{ color: 'var(--text-secondary)' }}>{n.content}</div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
