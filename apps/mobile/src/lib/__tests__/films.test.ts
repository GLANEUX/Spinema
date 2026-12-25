import { authClient } from '../auth';
import {
  FilmsError,
  OFFLINE,
  addToCollection,
  addToMyList,
  createCollection,
  fillCollection,
  deleteCollection,
  getCategories,
  getCollection,
  getCollections,
  getCloseFilms,
  getFilm,
  getForYou,
  getMyFilms,
  getSurprise,
  markSeen,
  removeFromCollection,
  renameCollection,
  unmarkSeen,
  getMyList,
  inTurn,
  knownFilm,
  messageOf,
  removeFromMyList,
  searchFilms,
  discoverFilms,
  UNKNOWN,
} from '../films';

jest.mock('../auth', () => ({ authClient: { getCookie: jest.fn(async () => 'session=abc') } }));
jest.mock('../api', () => ({ API_URL: 'https://api.test' }));

const fetchMock = jest.spyOn(globalThis, 'fetch');
const answer = (status: number, body?: unknown) =>
  ({ status, ok: status < 400, json: async () => body }) as Response;

beforeEach(() => fetchMock.mockReset());

describe('films client', () => {
  it('sends the session cookie to the Spinema API', async () => {
    fetchMock.mockResolvedValue(answer(200, { page: 1, totalPages: 1, results: [] }));
    await searchFilms('la cité', 2);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.test/films/search?q=la%20cit%C3%A9&page=2',
      expect.objectContaining({
        method: 'GET',
        credentials: 'omit',
        headers: expect.objectContaining({ cookie: 'session=abc' }),
      }),
    );
    expect(authClient.getCookie).toHaveBeenCalled();
  });

  it('asks a crate of films, narrowed or not', async () => {
    fetchMock.mockResolvedValue(answer(200, { page: 1, totalPages: 1, results: [] }));
    await discoverFilms({ list: 'tendances', genres: [], decade: null }, 1);
    expect(fetchMock.mock.calls[0]![0]).toBe(
      'https://api.test/films/discover?list=tendances&page=1',
    );
    await discoverFilms({ list: 'mieux-notes', genres: [27, 35], decade: 'avant-1970' }, 3);
    expect(fetchMock.mock.calls[1]![0]).toBe(
      'https://api.test/films/discover?list=mieux-notes&page=3&genres=27%2C35&decade=avant-1970',
    );
  });

  it('shows the API’s French messages, never the framework’s English ones', async () => {
    fetchMock.mockResolvedValueOnce(
      answer(404, { code: 'FILM_NOT_FOUND', message: 'Film inconnu.' }),
    );
    await expect(getFilm(1)).rejects.toMatchObject({ message: 'Film inconnu.' });
    fetchMock.mockResolvedValueOnce(answer(404, { message: 'Route GET:/x not found' }));
    await expect(getFilm(1)).rejects.toMatchObject({ message: UNKNOWN });
    fetchMock.mockResolvedValueOnce(
      answer(413, { code: 'FST_ERR_CTP_BODY_TOO_LARGE', message: 'Request body is too large' }),
    );
    await expect(getFilm(1)).rejects.toMatchObject({ message: UNKNOWN });
  });

  it('reads films, my list, and adds or removes', async () => {
    fetchMock.mockResolvedValueOnce(answer(200, { tmdbId: 1 }));
    expect(await getFilm(1)).toEqual({ tmdbId: 1 });
    fetchMock.mockResolvedValueOnce(answer(200, { films: [{ tmdbId: 2 }] }));
    expect(await getMyList()).toEqual([{ tmdbId: 2 }]);
    fetchMock.mockResolvedValueOnce(answer(200, { film: { tmdbId: 3 } }));
    await addToMyList(3);
    expect(fetchMock.mock.calls[2]![1]).toMatchObject({ method: 'PUT' });
    fetchMock.mockResolvedValueOnce(answer(204));
    expect(await removeFromMyList(3)).toBeUndefined();
    expect(fetchMock.mock.calls[3]![0]).toBe('https://api.test/me/a-voir/3');
  });

  it('reads « Pour toi », what goes with a film, and which are mine', async () => {
    const groups = [{ because: 'aime', film: { tmdbId: 1, title: 'A' }, films: [{ tmdbId: 71 }] }];
    fetchMock.mockResolvedValueOnce(answer(200, { missing: 0, groups }));
    expect(await getForYou()).toEqual({ missing: 0, groups });
    fetchMock.mockResolvedValueOnce(answer(200, { films: [{ tmdbId: 72 }] }));
    expect(await getCloseFilms(1)).toEqual([{ tmdbId: 72 }]);
    fetchMock.mockResolvedValueOnce(answer(200, { toSee: [1], seen: [], liked: [] }));
    expect(await getMyFilms()).toEqual({ toSee: [1], seen: [], liked: [] });
    fetchMock.mockResolvedValueOnce(answer(200, { missing: 1, films: [] }));
    expect(await getSurprise('list=pour-toi')).toEqual({ missing: 1, films: [] });
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      'https://api.test/me/pour-toi',
      'https://api.test/films/1/proches',
      'https://api.test/me/films',
      'https://api.test/me/machine/surprise?list=pour-toi',
    ]);
    // Their pages will open with their title and poster.
    expect([knownFilm(71), knownFilm(72)]).toEqual([{ tmdbId: 71 }, { tmdbId: 72 }]);
  });

  it('says whether a film was liked, or takes it back', async () => {
    fetchMock.mockResolvedValue(answer(200, { film: { tmdbId: 1, seen: true } }));
    await markSeen(1, true);
    await markSeen(1, null);
    expect(fetchMock.mock.calls.map(([, init]) => init?.body)).toEqual([
      '{"liked":true}',
      '{"liked":null}',
    ]);
  });

  it('marks films seen and handles collections and categories', async () => {
    const url = (i: number) => fetchMock.mock.calls[i]![0];
    const init = (i: number) => fetchMock.mock.calls[i]![1] as RequestInit;
    fetchMock.mockResolvedValueOnce(answer(200, { film: { tmdbId: 1, seen: true } }));
    await markSeen(1);
    expect([url(0), init(0).method]).toEqual(['https://api.test/me/vus/1', 'PUT']);
    expect(init(0).body).toBeUndefined();
    fetchMock.mockResolvedValueOnce(answer(204));
    await unmarkSeen(1);
    expect(init(1).method).toBe('DELETE');

    fetchMock.mockResolvedValueOnce(answer(200, { collections: [{ id: 'c', name: 'DVD' }] }));
    expect(await getCollections()).toEqual([{ id: 'c', name: 'DVD' }]);
    fetchMock.mockResolvedValueOnce(answer(201, { collection: { id: 'c', name: 'DVD' } }));
    expect(await createCollection('DVD')).toEqual({ id: 'c', name: 'DVD' });
    expect(init(3)).toMatchObject({
      method: 'POST',
      body: JSON.stringify({ name: 'DVD', tmdbIds: [] }),
      headers: expect.objectContaining({ 'content-type': 'application/json' }),
    });
    fetchMock.mockResolvedValueOnce(answer(200, { collection: { id: 'c', name: 'Blu-ray' } }));
    expect(await renameCollection('c', 'Blu-ray')).toEqual({ id: 'c', name: 'Blu-ray' });
    expect([url(4), init(4).method]).toEqual(['https://api.test/me/collections/c', 'PATCH']);
    fetchMock.mockResolvedValueOnce(answer(204));
    await deleteCollection('c');
    expect(init(5).method).toBe('DELETE');
    fetchMock.mockResolvedValueOnce(answer(200, { collection: { id: 'c' }, films: [] }));
    expect(await getCollection('c')).toEqual({ collection: { id: 'c' }, films: [] });
    fetchMock.mockResolvedValueOnce(answer(200, { film: { tmdbId: 2 } }));
    await addToCollection('c', 2);
    expect([url(7), init(7).method]).toEqual(['https://api.test/me/collections/c/films/2', 'PUT']);
    fetchMock.mockResolvedValueOnce(answer(204));
    await removeFromCollection('c', 2);
    expect(init(8).method).toBe('DELETE');
    fetchMock.mockResolvedValueOnce(answer(200, { categories: [{ key: 'genre:27' }] }));
    expect(await getCategories()).toEqual([{ key: 'genre:27' }]);
    expect(init(9).body).toBeUndefined();
    fetchMock.mockResolvedValueOnce(answer(200, { tmdbIds: [2] }));
    expect(await fillCollection('c', [2, 5])).toEqual({ tmdbIds: [2] });
    expect([url(10), init(10).method, init(10).body]).toEqual([
      'https://api.test/me/collections/c/films',
      'POST',
      JSON.stringify({ tmdbIds: [2, 5] }),
    ]);
  });

  it('turns failures into French messages', async () => {
    fetchMock.mockResolvedValueOnce(
      answer(403, { code: 'FILM_AGE_RESTRICTED', message: 'Pas à ton âge.' }),
    );
    await expect(getFilm(2)).rejects.toMatchObject({
      status: 403,
      code: 'FILM_AGE_RESTRICTED',
      message: 'Pas à ton âge.',
    });
    fetchMock.mockResolvedValueOnce({
      status: 502,
      ok: false,
      json: async () => {
        throw new Error('html');
      },
    } as unknown as Response);
    const error = await getFilm(2).catch((e: unknown) => e);
    expect(messageOf(error)).toBe('Une erreur est survenue. Réessaie dans un instant.');
    fetchMock.mockRejectedValueOnce(new TypeError('Network request failed'));
    await expect(getMyList()).rejects.toEqual(new FilmsError(OFFLINE, 0));
    expect(messageOf(new Error('x'))).toBe('Une erreur est survenue. Réessaie dans un instant.');
  });

  it('lets an abort through untouched', async () => {
    const ctrl = new AbortController();
    ctrl.abort();
    const abort = new Error('aborted');
    fetchMock.mockRejectedValueOnce(abort);
    await expect(getFilm(1, ctrl.signal)).rejects.toBe(abort);
  });

  it('remembers the films a list showed, the last thousand of them', async () => {
    const film = (tmdbId: number) => ({ tmdbId, title: `Film ${tmdbId}` });
    fetchMock.mockResolvedValueOnce(answer(200, { films: [film(1), film(2)] }));
    await getMyList();
    expect(knownFilm(1)).toEqual(film(1));
    expect(knownFilm(9999)).toBeUndefined();
    fetchMock.mockResolvedValueOnce(
      answer(200, {
        page: 1,
        totalPages: 1,
        results: Array.from({ length: 999 }, (_, i) => film(100 + i)),
      }),
    );
    await searchFilms('x', 1);
    expect(knownFilm(1)).toBeUndefined();
    expect(knownFilm(2)).toEqual(film(2));
    expect(knownFilm(1098)).toEqual(film(1098));
  });

  it('reads a list only once the changes on their way are over', async () => {
    const log: string[] = [];
    fetchMock.mockImplementation(async (url, init) => {
      const name = `${init?.method} ${String(url).split('/').pop()}`;
      log.push(name);
      await new Promise((resolve) => setTimeout(resolve, 5));
      if (name === 'PUT 2') return answer(500);
      return answer(200, { films: [] });
    });
    const first = inTurn(() => markSeen(1));
    const refused = expect(inTurn(() => markSeen(2))).rejects.toBeInstanceOf(FilmsError);
    await getMyList();
    expect(log).toEqual(['PUT 1', 'PUT 2', 'GET a-voir']);
    await Promise.all([first, refused]);
  });

  it('does not wait for ever when a change hangs', async () => {
    jest.useFakeTimers();
    let free = () => {};
    const stuck = inTurn(() => new Promise<void>((resolve) => (free = resolve)));
    fetchMock.mockResolvedValue(answer(200, { films: [] }));
    const list = getMyList();
    await jest.advanceTimersByTimeAsync(2900);
    expect(fetchMock).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(200);
    await expect(list).resolves.toEqual([]);
    free();
    await stuck;
    jest.useRealTimers();
  });
});
