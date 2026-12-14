import { describe, expect, it, vi } from 'vitest';
import { createTmdb, TmdbUnavailable } from './tmdb';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

describe('TMDB client', () => {
  it('searches in French, never adult titles, with the token in a header', async () => {
    const fetch = vi.fn(async (_url: URL | RequestInfo, _init?: RequestInit) =>
      json({ page: 1, total_pages: 3, results: [{ id: 10 }, { id: 11 }] }),
    );
    const tmdb = createTmdb({ token: 'secret', fetch: fetch as typeof globalThis.fetch });
    expect(await tmdb.search('coraline', 1)).toEqual({ page: 1, totalPages: 3, ids: [10, 11] });
    const [url, init] = fetch.mock.calls[0]!;
    const address = new URL(String(url));
    expect(address.pathname).toBe('/3/search/movie');
    expect(address.searchParams.get('language')).toBe('fr-FR');
    expect(address.searchParams.get('include_adult')).toBe('false');
    expect(address.searchParams.get('query')).toBe('coraline');
    expect(String(url)).not.toContain('secret');
    expect((init!.headers as Record<string, string>).authorization).toBe('Bearer secret');
  });

  it('asks a film with its certifications, videos and credits; null when unknown', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(json({ id: 10, title: 'Coraline', original_title: 'Coraline' }))
      .mockResolvedValueOnce(json({ status_message: 'not found' }, 404))
      .mockResolvedValueOnce(json({ status_message: 'not found' }, 404));
    const tmdb = createTmdb({ token: 't', fetch });
    const movie = await tmdb.movie(10);
    expect(movie).toMatchObject({ id: 10, genres: [], videos: { results: [] } });
    expect(String(fetch.mock.calls[0]![0])).toContain(
      'append_to_response=release_dates%2Cvideos%2Ccredits',
    );
    expect(await tmdb.movie(99)).toBeNull();
    expect(await tmdb.search('rien', 1)).toEqual({ page: 1, totalPages: 0, ids: [] });
  });

  it('says it is unavailable without a token, when down, or with a strange answer', async () => {
    await expect(createTmdb({}).search('x', 1)).rejects.toBeInstanceOf(TmdbUnavailable);
    const down = createTmdb({ token: 't', fetch: vi.fn().mockRejectedValue(new Error('offline')) });
    await expect(down.movie(1)).rejects.toBeInstanceOf(TmdbUnavailable);
    const error = createTmdb({ token: 't', fetch: vi.fn().mockResolvedValue(json({}, 500)) });
    await expect(error.movie(1)).rejects.toBeInstanceOf(TmdbUnavailable);
    const odd = createTmdb({ token: 't', fetch: vi.fn().mockResolvedValue(json({ id: 'x' })) });
    await expect(odd.movie(1)).rejects.toBeInstanceOf(TmdbUnavailable);
  });
});
