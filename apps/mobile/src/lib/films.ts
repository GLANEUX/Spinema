import type {
  DecadeKey,
  DiscoverList,
  Category,
  CollectionSummary,
  Film,
  FilmSearch,
  FilmSummary,
  MachineSetup,
  NowShowing,
  ShelfFilm,
} from '@spinema/shared';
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
export const UNKNOWN = 'Une erreur est survenue. Réessaie dans un instant.';

/** Calls the Spinema API with the session cookie (expo-secure-store), never TMDB directly. */
async function request<T>(
  path: string,
  { method = 'GET', signal, body }: { method?: string; signal?: AbortSignal; body?: object } = {},
): Promise<T> {
  const cookie = await authClient.getCookie();
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      signal,
      credentials: 'omit',
      headers: {
        cookie,
        accept: 'application/json',
        ...(body ? { 'content-type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new FilmsError(OFFLINE, 0);
  }
  if (res.status === 204) return undefined as T;
  const answer = (await res.json().catch(() => null)) as {
    message?: string;
    code?: string;
  } | null;
  if (!res.ok) {
    // Our own errors carry a code and a French message; Fastify's own (« Not Found »…) do not.
    const ours = answer?.code && !answer.code.startsWith('FST_') && answer.message;
    throw new FilmsError(ours || UNKNOWN, res.status, answer?.code);
  }
  return answer as T;
}

export type ListedFilm = ShelfFilm & { addedAt: string };

export const searchFilms = (query: string, page: number, signal?: AbortSignal) =>
  request<FilmSearch>(`/films/search?q=${encodeURIComponent(query)}&page=${page}`, { signal });

export interface Shelf {
  list: DiscoverList;
  genre: number | null;
  decade: DecadeKey | null;
}

/** « Rechercher » with nothing typed: trends, or the catalogue by popularity or rating. */
export function discoverFilms(shelf: Shelf, page: number, signal?: AbortSignal) {
  const params = new URLSearchParams({ list: shelf.list, page: String(page) });
  if (shelf.genre !== null) params.set('genre', String(shelf.genre));
  if (shelf.decade !== null) params.set('decade', shelf.decade);
  return request<FilmSearch>(`/films/discover?${params.toString()}`, { signal });
}

export const getFilm = (tmdbId: number, signal?: AbortSignal) =>
  request<Film>(`/films/${tmdbId}`, { signal });

export const getMyList = async (signal?: AbortSignal) =>
  (await request<{ films: ListedFilm[] }>('/me/a-voir', { signal })).films;

export const addToMyList = (tmdbId: number) =>
  request<{ film: FilmSummary }>(`/me/a-voir/${tmdbId}`, { method: 'PUT' });

export const removeFromMyList = (tmdbId: number) =>
  request<void>(`/me/a-voir/${tmdbId}`, { method: 'DELETE' });

// --- Seen films ---

export const markSeen = (tmdbId: number) =>
  request<{ film: ShelfFilm }>(`/me/vus/${tmdbId}`, { method: 'PUT' });

export const getSeen = async (signal?: AbortSignal) =>
  (await request<{ films: (ShelfFilm & { seenAt: string })[] }>('/me/vus', { signal })).films;

export const unmarkSeen = (tmdbId: number) =>
  request<void>(`/me/vus/${tmdbId}`, { method: 'DELETE' });

// --- Collections (« cartons ») ---

/** Same limit as the API (apps/api/src/shelf.ts). */
export const COLLECTION_NAME_MAX = 40;

export const getCollections = async (signal?: AbortSignal) =>
  (await request<{ collections: CollectionSummary[] }>('/me/collections', { signal })).collections;

export const createCollection = async (name: string) =>
  (
    await request<{ collection: CollectionSummary }>('/me/collections', {
      method: 'POST',
      body: { name },
    })
  ).collection;

export const renameCollection = async (id: string, name: string) =>
  (
    await request<{ collection: { id: string; name: string } }>(`/me/collections/${id}`, {
      method: 'PATCH',
      body: { name },
    })
  ).collection;

export const deleteCollection = (id: string) =>
  request<void>(`/me/collections/${id}`, { method: 'DELETE' });

export const getCollection = (id: string, signal?: AbortSignal) =>
  request<{ collection: { id: string; name: string }; films: ShelfFilm[] }>(
    `/me/collections/${id}`,
    { signal },
  );

export const addToCollection = (id: string, tmdbId: number) =>
  request<{ film: FilmSummary }>(`/me/collections/${id}/films/${tmdbId}`, { method: 'PUT' });

export const removeFromCollection = (id: string, tmdbId: number) =>
  request<void>(`/me/collections/${id}/films/${tmdbId}`, { method: 'DELETE' });

// --- Automatic categories of the films still to see ---

export const getCategories = async (signal?: AbortSignal) =>
  (await request<{ categories: Category[] }>('/me/categories', { signal })).categories;

// --- Slot machine and « À l'affiche » ---

export const getMachine = (signal?: AbortSignal) =>
  request<MachineSetup>('/me/machine', { signal });

export const getNowShowing = async (signal?: AbortSignal) =>
  (await request<{ nowShowing: NowShowing | null }>('/me/a-l-affiche', { signal })).nowShowing;

export const showFilm = async (tmdbId: number) =>
  (await request<{ nowShowing: NowShowing }>(`/me/a-l-affiche/${tmdbId}`, { method: 'PUT' }))
    .nowShowing;

export const ejectFilm = () => request<void>('/me/a-l-affiche', { method: 'DELETE' });

/** Message of any error, for a Note. */
export const messageOf = (error: unknown) =>
  error instanceof FilmsError ? error.message : UNKNOWN;
