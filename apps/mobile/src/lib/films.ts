import type { Film, FilmSearch, FilmSummary } from '@spinema/shared';
import { API_URL } from './api';
import { authClient } from './auth';

/** A film call that failed, with a message ready to show (in French). */
export class FilmsError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
  }
}

export const OFFLINE = 'Pas de réseau. Vérifie ta connexion et réessaie.';
const UNKNOWN = 'Une erreur est survenue. Réessaie dans un instant.';

/** Calls the Spinema API with the session cookie (expo-secure-store), never TMDB directly. */
async function request<T>(
  path: string,
  { method = 'GET', signal }: { method?: string; signal?: AbortSignal } = {},
): Promise<T> {
  const cookie = await authClient.getCookie();
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      signal,
      credentials: 'omit',
      headers: { cookie, accept: 'application/json' },
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new FilmsError(OFFLINE, 0);
  }
  if (res.status === 204) return undefined as T;
  const body = (await res.json().catch(() => null)) as { message?: string; code?: string } | null;
  if (!res.ok) throw new FilmsError(body?.message ?? UNKNOWN, res.status, body?.code);
  return body as T;
}

export type ListedFilm = FilmSummary & { addedAt: string };

export const searchFilms = (query: string, page: number, signal?: AbortSignal) =>
  request<FilmSearch>(`/films/search?q=${encodeURIComponent(query)}&page=${page}`, { signal });

export const getFilm = (tmdbId: number, signal?: AbortSignal) =>
  request<Film>(`/films/${tmdbId}`, { signal });

export const getMyList = async (signal?: AbortSignal) =>
  (await request<{ films: ListedFilm[] }>('/me/a-voir', { signal })).films;

export const addToMyList = (tmdbId: number) =>
  request<{ film: FilmSummary }>(`/me/a-voir/${tmdbId}`, { method: 'PUT' });

export const removeFromMyList = (tmdbId: number) =>
  request<void>(`/me/a-voir/${tmdbId}`, { method: 'DELETE' });

/** Message of any error, for a Note. */
export const messageOf = (error: unknown) =>
  error instanceof FilmsError ? error.message : UNKNOWN;
