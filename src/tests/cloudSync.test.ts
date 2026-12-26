import { describe, expect, it } from 'vitest';
import { mergeAppStates } from '../lib/cloudSync';
import { isSupabaseConfigured, resolveSupabaseConfig, supabase } from '../lib/supabase';
import { createInitialState } from '../lib/storage';
import { createSM2Card, reviewSM2Card } from '../lib/sm2';

describe('Cloud sync merge and offline fallback', () => {
  it('gracefully runs in local-only mode when Supabase env vars are absent', () => {
    expect(isSupabaseConfigured).toBe(false);
    expect(supabase).toBeNull();
  });

  it('resolves VITE_ and NEXT_PUBLIC_ Supabase client environment variables cleanly', () => {
    expect(
      resolveSupabaseConfig({
        VITE_SUPABASE_URL: 'https://vite-proj.supabase.co',
        VITE_SUPABASE_ANON_KEY: 'vite-anon-key-12345',
      }),
    ).toEqual({
      url: 'https://vite-proj.supabase.co',
      anonKey: 'vite-anon-key-12345',
      configured: true,
    });

    expect(
      resolveSupabaseConfig({
        NEXT_PUBLIC_SUPABASE_URL: 'https://vercel-proj.supabase.co',
        NEXT_PUBLIC_SUPABASE_ANON_KEY: 'vercel-anon-key-12345',
      }),
    ).toEqual({
      url: 'https://vercel-proj.supabase.co',
      anonKey: 'vercel-anon-key-12345',
      configured: true,
    });

    expect(
      resolveSupabaseConfig({
        NEXT_PUBLIC_SUPABASE_URL: 'https://vercel-pub.supabase.co',
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_123456',
      }),
    ).toEqual({
      url: 'https://vercel-pub.supabase.co',
      anonKey: 'sb_publishable_123456',
      configured: true,
    });

    expect(
      resolveSupabaseConfig({
        NEXT_PUBLIC_SUPABASE_URL: 'not-a-valid-url',
        NEXT_PUBLIC_SUPABASE_ANON_KEY: 'vercel-anon-key-12345',
      }).configured,
    ).toBe(false);
  });

  it('merges local and remote state without losing XP, badges, cards, or writings', () => {
    const local = createInitialState();
    local.character.totalXp = 200;
    local.character.stats.listening = 55;
    local.character.unlockedBadges = ['first-steps'];
    local.cards = [
      createSM2Card({
        id: 'card-shared',
        kind: 'vocab',
        skill: 'vocab',
        front: 'pragmatic',
        back: 'practical',
        now: new Date('2026-12-20T10:00:00Z'),
      }),
      createSM2Card({
        id: 'card-local',
        kind: 'mistake',
        skill: 'grammar',
        front: 'local card',
        back: 'answer',
      }),
    ];

    const remote = createInitialState();
    remote.character.totalXp = 340;
    remote.character.stats.reading = 72;
    remote.character.unlockedBadges = ['boss-slayer'];
    remote.cards = [
      reviewSM2Card(
        createSM2Card({
          id: 'card-shared',
          kind: 'vocab',
          skill: 'vocab',
          front: 'pragmatic',
          back: 'practical',
          now: new Date('2026-12-20T10:00:00Z'),
        }),
        4,
        new Date('2026-12-25T10:00:00Z'),
      ),
      createSM2Card({
        id: 'card-remote',
        kind: 'vocab',
        skill: 'vocab',
        front: 'remote card',
        back: 'meaning',
      }),
    ];

    const merged = mergeAppStates(local, remote);
    expect(merged.character.totalXp).toBe(340);
    expect(merged.character.stats.listening).toBe(55);
    expect(merged.character.stats.reading).toBe(72);
    expect(merged.character.unlockedBadges).toEqual(expect.arrayContaining(['first-steps', 'boss-slayer']));
    expect(merged.cards.map((c) => c.id)).toEqual(expect.arrayContaining(['card-shared', 'card-local', 'card-remote']));
    expect(merged.cards.find((c) => c.id === 'card-shared')?.repetitions).toBe(1);
  });
});
