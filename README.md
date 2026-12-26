# English Quest

A local-first, gamified 4-skill English proficiency learning web application (CEFR A2–C1). Train **Listening**, **Speaking**, **Reading**, **Writing**, **Grammar**, and **Vocabulary** inside an RPG guild interface with offline knowledge packs, optional live web lookup, PWA home-screen install, and optional **Supabase cross-device sync** (PC ↔ Phone).

## Quick Start

Requires **Node.js 20+** and **npm**.

```bash
git clone https://github.com/Newtee0bit/english-quest.git
cd english-quest
npm install
npm run dev
```

Open the printed local URL (default `http://localhost:5173`). The app works completely offline in **local-first mode** with zero environment variables required.

### Scripts

```bash
npm run typecheck   # TypeScript strict check
npm test            # Run Vitest unit, adapter, integration, and smoke tests
npm run build       # Production build (bundles dist/ and local knowledge packs)
npm run preview     # Preview the production build locally
```

## Features

- **RPG Progression & Identity**
  - Customizable character name and 4 classes (**Scholar**, **Orator**, **Explorer**, **Chronicler**), each with a `+15% EXP` skill bonus.
  - Leveling curve, rank titles (`Apprentice` → `Grandmaster`), level-up celebration modal, optional Web Audio chimes, **Sunlit Atlas (Light)** and **Lantern Study (Dark)** themes.
  - Interactive **6-Stat Skill Radar** (Listening, Speaking, Reading, Writing, Grammar, Vocab), daily quests with claimable EXP, streak tracker, and unlockable badges.
- **All 4 Interactive Skills**
  - **Listening**: Browser TTS (`speechSynthesis`) with accent (`en-US`, `en-GB`, `en-AU`) and speed controls, **Exam Mode** replay limit (2 replays max), comprehension quiz, and post-answer transcript reveal.
  - **Speaking**: Browser `SpeechRecognition` (STT) + optional `MediaRecorder` microphone playback, shadowing drills and timed speaking prompts, keyword coverage/WPM/filler scoring, and rubric self-check. Includes manual transcript editing fallback.
  - **Reading**: Timed passages with clickable highlighted vocabulary (add directly to Vault), comprehension questions, and per-option explanations.
  - **Writing**: Timed composition desk with live word counter, readability metrics, academic vocabulary & discourse connector detection, style hints, rubric checklist, and saved writing history.
- **Vocabulary, Grammar, Assessment & Spaced Repetition**
  - CEFR-filtered (`A2`–`C1`) vocabulary flashcards with pronunciation and grammar drills with immediate rationales.
  - **Placement Test** estimating CEFR tier (`A2`–`C1`), including TTS audio playback for listening items.
  - **Boss Battle Arena** timed mock exams with Boss HP bar, 3 Focus Hearts, and victory/defeat rewards.
  - **Mistake & Vocab Vault** powered by **SM-2 spaced repetition** (`Again`, `Hard`, `Good`, `Easy` with interval previews). Missed quiz items are logged automatically.
- **Local-First Knowledge Packs (`data/knowledge/`)**
  - Auto-discovered and bundled by Vite at dev/build time (`localKnowledgePacksPlugin`):
    - **Vocabulary** (`vocab-pack.json`): **36** CEFR B1–C1 / AWL entries.
    - **Grammar** (`grammar-pack.json`): **12** topics (**36** practice items) with rules, formulas, and option explanations.
    - **Listening** (`listening-pack.json`): **8** multi-speaker TTS-ready modules (**28** questions).
    - **Speaking** (`speaking-pack.json`): **10** shadowing drills + **12** Part 1–3 timed prompts (**22** total).
    - **Reading** (`reading-pack.json`): **6** timed passages (**30** questions) with highlighted vocabulary.
    - **Writing** (`writing-pack.json`): **6** structured tasks (email, opinion essay, report/summary).
    - **Placement Exam** (`placement-exam.json`): **20** calibrated CEFR A2–C1 items (5 each: grammar, vocab, reading, listening).
  - Ships with built-in fallback seeds so every module remains runnable even if a pack file is removed.
- **Live Web Lookup ("Find More Knowledge")**
  - Uses keyless, CORS-enabled public APIs with `credentials: 'omit'` and independent timeouts:
    - **Free Dictionary API** (`api.dictionaryapi.dev`) for definitions, phonetics, and audio.
    - **Tatoeba v1 API** (`api.tatoeba.org/v1/sentences?lang=eng&sort=relevance`) for example sentences with attribution and license metadata.
    - **Wikimedia REST + Action API** (`simple.wikipedia.org` with `en.wikipedia.org` fallback) for concise reading passages.
    - **Datamuse API** (`api.datamuse.com`) is optional/non-blocking and automatically disabled starting `2027-02-01` (key transition date).
- **Mobile PWA**
  - Includes `public/manifest.webmanifest` and vector app icons for **Add to Home Screen** on iOS Safari and Android Chrome.

## Optional: Supabase Cross-Device Sync (Solo-Owner Mode)

1. Create a free project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** and run `supabase/migrations/001_english_quest_schema.sql`.
   - Creates `profiles`, `srs_cards`, `writings`, and `library_items` with **strict Row Level Security (`ENABLE` + `FORCE ROW LEVEL SECURITY`)** scoped to `(select auth.uid()) = user_id`.
3. **Lock down sign-ups for solo personal use:**
   - Under **Authentication → Users → Add User**, create your single owner account manually (enable **Auto Confirm User**).
   - Under **Authentication → Sign In / Providers** (or **Auth Settings**), turn **OFF** **Allow new users to sign up** so strangers cannot register against your public Vercel URL.
4. Under **Authentication → URL Configuration**, add your local (`http://localhost:5173`) and deployed Vercel URLs to **Redirect URLs**.
5. Copy `.env.example` to `.env.local` and fill in your **Project URL** and **anon public key** (never use the `service_role` key in the browser!):

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_PUBLIC_ANON_KEY
```

6. Restart `npm run dev` and open **Character → Cross-Device Cloud Sync** to sign in as the owner (**Email + Password** or **Magic Link** with `shouldCreateUser: false`) and sync bidirectionally. Conflict resolution merges XP, stats, badges, SM-2 cards (by latest review), writings, and saved web items without dropping offline progress.

## Deploy to Vercel

1. Import `Newtee0bit/english-quest` in [vercel.com/new](https://vercel.com/new) (Framework Preset: **Vite**).
2. (Optional) Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in **Project Settings → Environment Variables**.
3. Click **Deploy**. `vercel.json` configures SPA rewrites, knowledge pack caching, and security headers (`CSP`, `HSTS`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, and `Permissions-Policy: microphone=(self), camera=(), geolocation=()`).

## Security Notes

- Frontend code never stores or uses privileged keys (`service_role`). Only the public `anon` key is referenced via `VITE_SUPABASE_ANON_KEY`.
- `.env`, `.env.local`, and `.env.*.local` are gitignored; only `.env.example` with empty placeholders is committed.
- All user data is isolated per authenticated account by PostgreSQL RLS policies.
- No `dangerouslySetInnerHTML` or `eval` usage; Content Security Policy strictly restricts allowed script/connect origins.

## Project Structure

```text
.github/workflows/    CI verification (typecheck, test, build)
data/knowledge/       Offline JSON knowledge packs (auto-bundled at build time)
public/               PWA manifest and icons
supabase/migrations/  PostgreSQL schema with strict RLS policies
src/
  components/         Layout, SkillRadar, BrandEmblem, LevelUpModal, CloudSyncPanel
  context/            GameContext (state, persistence, XP, quests, SM-2, knowledge loader)
  data/               Built-in A2-C1 fallback seeds
  lib/                SM-2, RPG math, knowledge adapter, web APIs, Supabase & sync, analyzers
  pages/              Guild Hall, 4 skill studios, Practice, Assessment, Vault, Library, Character
  tests/              Vitest unit, real-pack integration, sync merge, web lookup, and smoke tests
  types/              Shared TypeScript domain interfaces
```

## License

MIT
