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
      'append_to_response=release_dates%2Cvideos%2Ccredits%2Cwatch%2Fproviders%2Crecommendations',
    );
    expect(movie!['watch/providers']).toBeUndefined();
    expect(await tmdb.movie(99)).toBeNull();
    expect(await tmdb.search('rien', 1)).toEqual({ page: 1, totalPages: 0, ids: [] });
  });

  it('keeps the French platforms of a film, not the other countries', async () => {
    const netflix = { provider_id: 8, provider_name: 'Netflix', logo_path: '/n.jpg' };
    const fetch = vi.fn().mockResolvedValue(
      json({
        id: 10,
        title: 'Coraline',
        original_title: 'Coraline',
        'watch/providers': {
          results: { US: { flatrate: [netflix] }, FR: { link: 'https://x.test', rent: [netflix] } },
        },
      }),
    );
    const movie = await createTmdb({ token: 't', fetch }).movie(10);
    expect(Object.keys(movie!['watch/providers']!.results)).toEqual(['FR']);
    expect(movie!['watch/providers']!.results.FR).toMatchObject({
      flatrate: [],
      rent: [{ provider_id: 8, display_priority: 999 }],
    });
  });

  it('lists trends and discovers by sort, genre, runtime, years and French certification', async () => {
    const fetch = vi.fn(async (_url: URL | RequestInfo) =>
      json({ page: 1, total_pages: 900, results: [{ id: 5 }] }),
    );
    const tmdb = createTmdb({ token: 't', fetch: fetch as typeof globalThis.fetch });
    expect(await tmdb.trending(1)).toEqual({ page: 1, totalPages: 500, ids: [5] });
    expect(new URL(String(fetch.mock.calls[0]![0])).pathname).toBe('/3/trending/movie/week');

    await tmdb.discover({ page: 2, sort: 'popular' });
    let params = new URL(String(fetch.mock.calls[1]![0])).searchParams;
    expect(params.get('sort_by')).toBe('popularity.desc');
    expect(params.get('include_adult')).toBe('false');
    expect(params.get('vote_count.gte')).toBeNull();
    expect(params.get('with_genres')).toBeNull();
    expect(params.get('with_runtime.lte')).toBeNull();
    expect(params.get('certification_country')).toBeNull();

    await tmdb.discover({
      page: 1,
      sort: 'top',
      genres: [27, 53],
      maxRuntime: 120,
      fromYear: 1990,
      toYear: 1999,
      maxCertification: '12',
    });
    params = new URL(String(fetch.mock.calls[2]![0])).searchParams;
    expect(params.get('sort_by')).toBe('vote_average.desc');
    expect(params.get('vote_count.gte')).toBe('300');
    expect(params.get('with_genres')).toBe('27|53');
    expect(params.get('with_runtime.lte')).toBe('120');
    expect(params.get('primary_release_date.gte')).toBe('1990-01-01');
    expect(params.get('primary_release_date.lte')).toBe('1999-12-31');
    expect(params.get('certification_country')).toBe('FR');
    expect(params.get('certification.lte')).toBe('12');

    await tmdb.discover({ page: 1, sort: 'popular', fromYear: null, toYear: 1969 });
    params = new URL(String(fetch.mock.calls[3]![0])).searchParams;
    expect(params.get('primary_release_date.gte')).toBeNull();
    expect(params.get('primary_release_date.lte')).toBe('1969-12-31');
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
