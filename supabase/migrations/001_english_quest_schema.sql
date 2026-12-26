-- English Quest — Supabase PostgreSQL Schema with Strict Row Level Security (RLS)
-- Apply this migration in the Supabase SQL Editor or via `supabase db push`.
-- Security model: every row belongs to auth.users(id); anon/other users have zero access.

create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. Player Profile, RPG Progression, Daily Quests & Exam Histories
create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  name text not null default 'Adventurer' check (char_length(name) <= 80),
  class_id text not null default 'scholar' check (class_id in ('scholar', 'orator', 'explorer', 'chronicler')),
  total_xp integer not null default 0 check (total_xp >= 0),
  stats jsonb not null default '{"listening":20,"speaking":18,"reading":22,"writing":18,"grammar":22,"vocab":24}'::jsonb,
  streak_days integer not null default 0 check (streak_days >= 0),
  best_streak integer not null default 0 check (best_streak >= 0),
  last_active_date text,
  active_dates jsonb not null default '[]'::jsonb,
  estimated_cefr text check (estimated_cefr is null or estimated_cefr in ('A2', 'B1', 'B2', 'C1')),
  unlocked_badges jsonb not null default '[]'::jsonb,
  boss_wins integer not null default 0 check (boss_wins >= 0),
  sessions_completed integer not null default 0 check (sessions_completed >= 0),
  correct_answers integer not null default 0 check (correct_answers >= 0),
  total_answers integer not null default 0 check (total_answers >= 0),
  web_saves integer not null default 0 check (web_saves >= 0),
  writing_count integer not null default 0 check (writing_count >= 0),
  speaking_count integer not null default 0 check (speaking_count >= 0),
  listening_count integer not null default 0 check (listening_count >= 0),
  reading_count integer not null default 0 check (reading_count >= 0),
  daily_quests jsonb not null default '{}'::jsonb,
  placement_history jsonb not null default '[]'::jsonb,
  boss_history jsonb not null default '[]'::jsonb,
  activity_history jsonb not null default '[]'::jsonb,
  settings jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;
alter table public.profiles force row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select using ((select auth.uid()) = user_id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert with check ((select auth.uid()) = user_id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "profiles_delete_own" on public.profiles;
create policy "profiles_delete_own" on public.profiles
  for delete using ((select auth.uid()) = user_id);

-- 2. Mistake & Vocab Vault (SM-2 Spaced Repetition Cards)
create table if not exists public.srs_cards (
  user_id uuid not null references auth.users(id) on delete cascade,
  card_id text not null check (char_length(card_id) <= 160),
  kind text not null check (kind in ('vocab', 'mistake')),
  skill text not null check (skill in ('listening', 'speaking', 'reading', 'writing', 'grammar', 'vocab')),
  front text not null check (char_length(front) <= 1000),
  back text not null check (char_length(back) <= 2000),
  context text,
  cefr text check (cefr is null or cefr in ('A2', 'B1', 'B2', 'C1')),
  ease_factor numeric(4,2) not null default 2.50 check (ease_factor >= 1.30 and ease_factor <= 4.00),
  interval_days integer not null default 0 check (interval_days >= 0),
  repetitions integer not null default 0 check (repetitions >= 0),
  lapses integer not null default 0 check (lapses >= 0),
  due_date text not null,
  created_at timestamptz not null default now(),
  last_reviewed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, card_id)
);

create index if not exists idx_srs_cards_user_due on public.srs_cards (user_id, due_date);
create index if not exists idx_srs_cards_user_updated on public.srs_cards (user_id, updated_at desc);

drop trigger if exists trg_srs_cards_updated_at on public.srs_cards;
create trigger trg_srs_cards_updated_at
  before update on public.srs_cards
  for each row execute function public.set_updated_at();

alter table public.srs_cards enable row level security;
alter table public.srs_cards force row level security;

drop policy if exists "srs_cards_select_own" on public.srs_cards;
create policy "srs_cards_select_own" on public.srs_cards
  for select using ((select auth.uid()) = user_id);

drop policy if exists "srs_cards_insert_own" on public.srs_cards;
create policy "srs_cards_insert_own" on public.srs_cards
  for insert with check ((select auth.uid()) = user_id);

drop policy if exists "srs_cards_update_own" on public.srs_cards;
create policy "srs_cards_update_own" on public.srs_cards
  for update using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "srs_cards_delete_own" on public.srs_cards;
create policy "srs_cards_delete_own" on public.srs_cards
  for delete using ((select auth.uid()) = user_id);

-- 3. Saved Writing Submissions
create table if not exists public.writings (
  user_id uuid not null references auth.users(id) on delete cascade,
  submission_id text not null check (char_length(submission_id) <= 120),
  prompt_id text not null,
  prompt_title text not null,
  text text not null check (char_length(text) <= 20000),
  word_count integer not null default 0 check (word_count >= 0),
  estimated_score integer not null default 0 check (estimated_score >= 0 and estimated_score <= 100),
  checked_rubric jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, submission_id)
);

create index if not exists idx_writings_user_updated on public.writings (user_id, updated_at desc);

drop trigger if exists trg_writings_updated_at on public.writings;
create trigger trg_writings_updated_at
  before update on public.writings
  for each row execute function public.set_updated_at();

alter table public.writings enable row level security;
alter table public.writings force row level security;

drop policy if exists "writings_select_own" on public.writings;
create policy "writings_select_own" on public.writings
  for select using ((select auth.uid()) = user_id);

drop policy if exists "writings_insert_own" on public.writings;
create policy "writings_insert_own" on public.writings
  for insert with check ((select auth.uid()) = user_id);

drop policy if exists "writings_update_own" on public.writings;
create policy "writings_update_own" on public.writings
  for update using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "writings_delete_own" on public.writings;
create policy "writings_delete_own" on public.writings
  for delete using ((select auth.uid()) = user_id);

-- 4. Saved Web Knowledge & Personal Library Items
create table if not exists public.library_items (
  user_id uuid not null references auth.users(id) on delete cascade,
  item_id text not null check (char_length(item_id) <= 160),
  item_type text not null check (item_type in ('vocab', 'passage', 'note')),
  payload jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, item_id)
);

create index if not exists idx_library_items_user_type on public.library_items (user_id, item_type);
create index if not exists idx_library_items_user_updated on public.library_items (user_id, updated_at desc);

drop trigger if exists trg_library_items_updated_at on public.library_items;
create trigger trg_library_items_updated_at
  before update on public.library_items
  for each row execute function public.set_updated_at();

alter table public.library_items enable row level security;
alter table public.library_items force row level security;

drop policy if exists "library_items_select_own" on public.library_items;
create policy "library_items_select_own" on public.library_items
  for select using ((select auth.uid()) = user_id);

drop policy if exists "library_items_insert_own" on public.library_items;
create policy "library_items_insert_own" on public.library_items
  for insert with check ((select auth.uid()) = user_id);

drop policy if exists "library_items_update_own" on public.library_items;
create policy "library_items_update_own" on public.library_items
  for update using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "library_items_delete_own" on public.library_items;
create policy "library_items_delete_own" on public.library_items
  for delete using ((select auth.uid()) = user_id);
