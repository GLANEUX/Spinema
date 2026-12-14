import { z } from 'zod';

/**
 * TMDB client (https://developer.themoviedb.org). The read access token stays on the server: the
 * app only talks to the Spinema API. French first, adult titles never.
 */

/** TMDB has no key here, is down or answered something unexpected. */
export class TmdbUnavailable extends Error {}

const searchSchema = z.object({
  page: z.number(),
  total_pages: z.number(),
  results: z.array(z.object({ id: z.number().int().positive() })),
});

const person = { id: z.number(), name: z.string() };
export const movieSchema = z.object({
  id: z.number().int().positive(),
  title: z.string(),
  original_title: z.string(),
  release_date: z.string().nullish(),
  poster_path: z.string().nullish(),
  backdrop_path: z.string().nullish(),
  runtime: z.number().nullish(),
  genres: z.array(z.object({ id: z.number() })).default([]),
  overview: z.string().nullish(),
  vote_average: z.number().nullish(),
  original_language: z.string().nullish(),
  production_countries: z.array(z.object({ iso_3166_1: z.string() })).default([]),
  release_dates: z
    .object({
      results: z.array(
        z.object({
          iso_3166_1: z.string(),
          release_dates: z.array(z.object({ certification: z.string() })),
        }),
      ),
    })
    .default({ results: [] }),
  videos: z
    .object({
      results: z.array(
        z.object({
          key: z.string(),
          site: z.string(),
          type: z.string(),
          official: z.boolean().default(false),
          iso_639_1: z.string().nullish(),
        }),
      ),
    })
    .default({ results: [] }),
  credits: z
    .object({
      cast: z.array(z.object({ ...person, character: z.string().nullish() })).default([]),
      crew: z.array(z.object({ ...person, job: z.string() })).default([]),
    })
    .default({ cast: [], crew: [] }),
});
export type TmdbMovie = z.infer<typeof movieSchema>;

export interface Tmdb {
  /** Ids of the films matching `query`, in TMDB's order. */
  search(query: string, page: number): Promise<{ page: number; totalPages: number; ids: number[] }>;
  /** Everything about one film, or null when TMDB does not know it. */
  movie(id: number): Promise<TmdbMovie | null>;
}

export function createTmdb({
  token,
  fetch: fetcher = globalThis.fetch,
  timeoutMs = 8000,
}: {
  token?: string;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
}): Tmdb {
  async function get(path: string, params: Record<string, string>): Promise<unknown> {
    if (!token) throw new TmdbUnavailable('TMDB_TOKEN is not set');
    const url = new URL(`https://api.themoviedb.org/3${path}`);
    for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
    let response: Response;
    try {
      response = await fetcher(url, {
        headers: { authorization: `Bearer ${token}`, accept: 'application/json' },
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (error) {
      throw new TmdbUnavailable(`TMDB unreachable: ${String(error)}`);
    }
    if (response.status === 404) return null;
    if (!response.ok) throw new TmdbUnavailable(`TMDB answered ${response.status}`);
    return response.json();
  }

  function parse<T>(schema: z.ZodType<T>, body: unknown): T {
    const parsed = schema.safeParse(body);
    if (!parsed.success) throw new TmdbUnavailable('Unexpected TMDB answer');
    return parsed.data;
  }

  return {
    async search(query, page) {
      const body = await get('/search/movie', {
        query,
        page: String(page),
        language: 'fr-FR',
        include_adult: 'false',
      });
      const found = parse(searchSchema, body ?? { page, total_pages: 0, results: [] });
      return {
        page: found.page,
        totalPages: found.total_pages,
        ids: found.results.map((r) => r.id),
      };
    },
    async movie(id) {
      const body = await get(`/movie/${id}`, {
        language: 'fr-FR',
        append_to_response: 'release_dates,videos,credits',
        include_video_language: 'fr,en,null',
      });
      return body === null ? null : parse(movieSchema, body);
    },
  };
}
