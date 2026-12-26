import { afterEach, describe, expect, it, vi } from 'vitest';
import { lookupEnglishWord, lookupSimpleReading } from '../lib/webLookup';

describe('Web knowledge lookup resilience', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('combines Free Dictionary and Tatoeba v1 while skipping Datamuse after 2027-02-01', async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes('dictionaryapi.dev')) {
        return {
          ok: true,
          json: async () => [
            {
              word: 'resilient',
              phonetic: '/rɪˈzɪl.jənt/',
              meanings: [
                {
                  partOfSpeech: 'adjective',
                  definitions: [{ definition: 'Able to recover quickly.', example: 'A resilient team adapts.' }],
                },
              ],
            },
          ],
        };
      }
      if (url.includes('api.tatoeba.org')) {
        expect(url).toContain('sort=relevance');
        return {
          ok: true,
          json: async () => ({
            data: [{ id: 101, text: 'She stayed resilient under pressure.', license: 'CC BY 2.0', owner: 'alice', is_unapproved: false }],
          }),
        };
      }
      throw new Error(`Unexpected URL: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = await lookupEnglishWord('resilient', { nowMs: Date.parse('2027-02-05T00:00:00Z') });
    expect(res.word).toBe('resilient');
    expect(res.tatoebaExamples).toHaveLength(1);
    expect(res.datamuseStatus).toBe('skipped-key-required');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('falls back to Tatoeba when Free Dictionary returns 404', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.includes('api.tatoeba.org')) {
          return {
            ok: true,
            json: async () => ({
              data: [{ id: 202, text: 'Keep calm and carry on.', license: 'CC BY 2.0' }],
            }),
          };
        }
        return { ok: false, json: async () => ({}) };
      }),
    );

    const res = await lookupEnglishWord('carry on', { nowMs: Date.parse('2027-02-05T00:00:00Z') });
    expect(res.tatoebaExamples[0].text).toBe('Keep calm and carry on.');
    expect(res.meanings[0].partOfSpeech).toBe('phrase');
  });

  it('uses Wikimedia REST search + extract and falls back from simple to en wikipedia', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.includes('simple.wikipedia.org')) {
          return { ok: true, json: async () => ({ pages: [] }) };
        }
        if (url.includes('en.wikipedia.org/w/rest.php/v1/search/page')) {
          return {
            ok: true,
            json: async () => ({ pages: [{ title: 'Solar energy', key: 'Solar_energy', description: 'Renewable power' }] }),
          };
        }
        if (url.includes('en.wikipedia.org/w/api.php')) {
          return {
            ok: true,
            json: async () => ({
              query: {
                pages: [
                  {
                    title: 'Solar energy',
                    extract: 'Solar energy is radiant light and heat from the Sun harnessed using technologies like solar panels.',
                  },
                ],
              },
            }),
          };
        }
        return { ok: false, json: async () => ({}) };
      }),
    );

    const summary = await lookupSimpleReading('solar energy');
    expect(summary.sourceWiki).toBe('en.wikipedia.org');
    expect(summary.title).toBe('Solar energy');
  });
});
