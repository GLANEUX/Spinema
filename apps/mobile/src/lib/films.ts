import type {
  AutoBox,
  DecadeKey,
  DiscoverList,
  CollectionSummary,
  Film,
  FilmSearch,
  FilmSummary,
  ForYou,
  ListedFilm,
  MachineSetup,
  MyFilmIds,
  NowShowing,
  ShelfFilm,
  SurpriseFilms,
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

let changes: Promise<void> | null = null;
/** A list waits this long at most for the changes on their way: a bad network never freezes it. */
const MAX_WAIT = 3000;

/** Does the changes one after the other, whatever page asked for them. */
export function inTurn<T>(work: () => Promise<T>): Promise<T> {
  const done = (changes ?? Promise.resolve()).then(work);
  const over: Promise<void> = done
    .then(
      () => {},
      () => {},
    )
    .then(() => {
      if (changes === over) changes = null;
    });
  changes = over;
  return done;
}

/** « Je l'ai vu », then straight back to the list: the list must already know. */
async function changesDone() {
  if (!changes) return;
  let timer: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([
    changes,
    new Promise((resolve) => {
      timer = setTimeout(resolve, MAX_WAIT);
    }),
  ]);
  clearTimeout(timer);
}

/** Calls the Spinema API with the session cookie (expo-secure-store), never TMDB directly. */
async function request<T>(
  path: string,
  { method = 'GET', signal, body }: { method?: string; signal?: AbortSignal; body?: object } = {},
): Promise<T> {
  if (method === 'GET') await changesDone();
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

const known = new Map<number, FilmSummary>();
/** Films remembered at once: far more than anybody scrolls through in one evening. */
const MAX_KNOWN = 1000;

/** Keeps what the lists showed: a film's page opens with its title and poster already there. */
function remember<T extends FilmSummary>(films: T[]): T[] {
  for (const film of films) {
    known.delete(film.tmdbId);
    known.set(film.tmdbId, film);
  }
  for (const id of known.keys()) {
    if (known.size <= MAX_KNOWN) break;
    known.delete(id);
  }
  return films;
}

/** The title and poster of a film seen in a list since the app opened. */
export const knownFilm = (tmdbId: number): FilmSummary | undefined => known.get(tmdbId);

async function search(path: string, signal?: AbortSignal): Promise<FilmSearch> {
  const found = await request<FilmSearch>(path, { signal });
  remember(found.results);
  return found;
}

export const searchFilms = (query: string, page: number, signal?: AbortSignal) =>
  search(`/films/search?q=${encodeURIComponent(query)}&page=${page}`, signal);

export interface Shelf {
  list: DiscoverList;
  /** Genre ids, empty for all. */
  genres: number[];
  decade: DecadeKey | null;
}

/** « Rechercher » with nothing typed: trends, or the catalogue by popularity or rating. */
export function discoverFilms(shelf: Shelf, page: number, signal?: AbortSignal) {
  const params = new URLSearchParams({ list: shelf.list, page: String(page) });
  if (shelf.genres.length > 0) params.set('genres', shelf.genres.join(','));
  if (shelf.decade !== null) params.set('decade', shelf.decade);
  return search(`/films/discover?${params.toString()}`, signal);
}

/** « Pour toi »: films recommended after those I liked or want to see. */
export async function getForYou(signal?: AbortSignal) {
  const mine = await request<ForYou>('/me/pour-toi', { signal });
  remember(mine.groups.flatMap((group) => group.films));
  return mine;
}

/** « Dans le même esprit ». */
export const getCloseFilms = async (tmdbId: number, signal?: AbortSignal) =>
  remember((await request<{ films: FilmSummary[] }>(`/films/${tmdbId}/proches`, { signal })).films);

/** Where my films are, to tick them on the shelves. */
export const getMyFilms = (signal?: AbortSignal) => request<MyFilmIds>('/me/films', { signal });

export const getFilm = (tmdbId: number, signal?: AbortSignal) =>
  request<Film>(`/films/${tmdbId}`, { signal });

export const getMyList = async (signal?: AbortSignal) =>
  remember((await request<{ films: ListedFilm[] }>('/me/a-voir', { signal })).films);

export const addToMyList = (tmdbId: number) =>
  request<{ film: FilmSummary }>(`/me/a-voir/${tmdbId}`, { method: 'PUT' });

export const removeFromMyList = (tmdbId: number) =>
  request<void>(`/me/a-voir/${tmdbId}`, { method: 'DELETE' });

// --- Seen films ---

/** `liked`: « J'ai aimé », « Pas pour moi », or null to take it back; left out, nothing is said. */
export const markSeen = (tmdbId: number, liked?: boolean | null) =>
  request<{ film: ShelfFilm }>(`/me/vus/${tmdbId}`, {
    method: 'PUT',
    body: liked === undefined ? undefined : { liked },
  });

export const getSeen = async (signal?: AbortSignal) =>
  remember(
    (await request<{ films: (ShelfFilm & { seenAt: string })[] }>('/me/vus', { signal })).films,
  );

export const unmarkSeen = (tmdbId: number) =>
  request<void>(`/me/vus/${tmdbId}`, { method: 'DELETE' });

// --- Collections (« cartons ») ---

/** Same limit as the API (apps/api/src/shelf.ts). */
export const COLLECTION_NAME_MAX = 40;

export const getCollections = async (signal?: AbortSignal) =>
  (await request<{ collections: CollectionSummary[] }>('/me/collections', { signal })).collections;

/** A new box, with films of my « À voir » already inside, the first one on top. */
export const createCollection = async (name: string, tmdbIds: number[] = []) =>
  (
    await request<{ collection: CollectionSummary }>('/me/collections', {
      method: 'POST',
      body: { name, tmdbIds },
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

export async function getCollection(id: string, signal?: AbortSignal) {
  const box = await request<{ collection: { id: string; name: string }; films: ListedFilm[] }>(
    `/me/collections/${id}`,
    { signal },
  );
  remember(box.films);
  return box;
}

export const addToCollection = (id: string, tmdbId: number) =>
  request<{ film: FilmSummary }>(`/me/collections/${id}/films/${tmdbId}`, { method: 'PUT' });

/** Several films of my « À voir » in a box at once. */
export const fillCollection = (id: string, tmdbIds: number[]) =>
  request<{ tmdbIds: number[] }>(`/me/collections/${id}/films`, {
    method: 'POST',
    body: { tmdbIds },
  });

export const removeFromCollection = (id: string, tmdbId: number) =>
  request<void>(`/me/collections/${id}/films/${tmdbId}`, { method: 'DELETE' });

// --- Automatic categories of the films still to see ---

export const getCategories = async (signal?: AbortSignal) =>
  (await request<{ categories: AutoBox[] }>('/me/categories', { signal })).categories;

// --- Slot machine and « À l'affiche » ---

export const getMachine = (signal?: AbortSignal) =>
  request<MachineSetup>('/me/machine', { signal });

/** Films from outside my lists; `query` comes from `surpriseQuery`. */
export const getSurprise = (query: string, signal?: AbortSignal) =>
  request<SurpriseFilms>(`/me/machine/surprise?${query}`, { signal });

export const getNowShowing = async (signal?: AbortSignal) =>
  (await request<{ nowShowing: NowShowing | null }>('/me/a-l-affiche', { signal })).nowShowing;

export const showFilm = async (tmdbId: number) =>
  (await request<{ nowShowing: NowShowing }>(`/me/a-l-affiche/${tmdbId}`, { method: 'PUT' }))
    .nowShowing;

export const ejectFilm = () => request<void>('/me/a-l-affiche', { method: 'DELETE' });

/** Message of any error, for a Note. */
export const messageOf = (error: unknown) =>
  error instanceof FilmsError ? error.message : UNKNOWN;
