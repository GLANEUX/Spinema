import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { BOX_PREVIEWS, type CollectionSummary, type Film } from '@spinema/shared';
import type { TicketMessage } from '../components/Ticket';
import {
  addToCollection,
  addToMyList,
  createCollection,
  getCollections,
  getFilm,
  inTurn,
  markSeen,
  messageOf,
  removeFromCollection,
  removeFromMyList,
  unmarkSeen,
} from './films';

type Said = Omit<TicketMessage, 'id'>;

/**
 * A film's page and what one does there: « À voir », « Je l'ai vu », the boxes. Each change shows
 * at once, then goes to the API; done, a ticket says it and can undo it; refused, the page goes
 * back to what it was and says why. Nothing here ever closes the page.
 */
export function useFilmPage(tmdbId: number) {
  const [film, setFilm] = useState<Film | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [boxes, setBoxes] = useState<CollectionSummary[] | null>(null);
  const [boxError, setBoxError] = useState<string | null>(null);
  const [ticket, setTicket] = useState<TicketMessage | null>(null);
  const [attempt, setAttempt] = useState(0);
  // The film as last changed: « Annuler » is pressed long after its key was drawn.
  const latest = useRef<Film | null>(null);

  function update(next: Film) {
    latest.current = next;
    setFilm(next);
  }

  const loadBoxes = useCallback(async (signal?: AbortSignal) => {
    try {
      setBoxes(await getCollections(signal));
      setBoxError(null);
    } catch (e) {
      if (!signal?.aborted) setBoxError(messageOf(e));
    }
  }, []);

  useEffect(() => {
    const ctrl = new AbortController();
    setError(null);
    getFilm(tmdbId, ctrl.signal)
      .then(update)
      .catch((e: unknown) => {
        if (!ctrl.signal.aborted) setError(messageOf(e));
      });
    void loadBoxes(ctrl.signal);
    return () => ctrl.abort();
  }, [tmdbId, attempt, loadBoxes]);

  /** Applies `patch` now and `work` in turn: two quick presses never cross on the way. */
  async function change(patch: Partial<Film>, work: () => Promise<unknown>, said?: Said) {
    const before = latest.current;
    if (!before) return;
    setActionError(null);
    update({ ...before, ...patch });
    try {
      await inTurn(work);
      if (said) setTicket({ ...said, id: Date.now() });
    } catch (e) {
      const undone = Object.fromEntries(
        Object.keys(patch).map((key) => [key, before[key as keyof Film]]),
      );
      update({ ...(latest.current ?? before), ...undone });
      setTicket(null);
      setActionError(messageOf(e));
    }
  }

  /** « Annuler » on the ticket. */
  const back = (patch: Partial<Film>, work: () => Promise<unknown>) => (): Promise<void> => {
    setTicket(null);
    AccessibilityInfo.announceForAccessibility('Annulé');
    return change(patch, work);
  };

  function toggleList() {
    const now = latest.current;
    if (!now) return;
    const { inMyList, seen, addedAt } = now;
    if (inMyList && !seen)
      return change({ inMyList: false, addedAt: null }, () => removeFromMyList(tmdbId), {
        icon: 'avoir',
        text: 'Retiré de tes films à voir',
        undo: back({ inMyList, addedAt }, () => addToMyList(tmdbId)),
      });
    // A film already seen goes back among those to see: it is one or the other.
    change(
      { inMyList: true, seen: false, addedAt: addedAt ?? new Date().toISOString() },
      async () => {
        if (!inMyList) await addToMyList(tmdbId);
        if (seen) await unmarkSeen(tmdbId);
      },
      {
        icon: 'avoir',
        text: seen ? 'Remis dans tes films à voir' : 'Ajouté à tes films à voir',
        undo: back({ inMyList, seen, addedAt }, async () => {
          if (seen) await markSeen(tmdbId);
          if (!inMyList) await removeFromMyList(tmdbId);
        }),
      },
    );
  }

  function toggleSeen() {
    const now = latest.current;
    if (!now) return;
    if (now.seen)
      return change({ seen: false }, () => unmarkSeen(tmdbId), {
        icon: 'vu',
        text: now.inMyList ? 'Remis dans tes films à voir' : 'Retiré de tes films déjà vus',
        undo: back({ seen: true }, () => markSeen(tmdbId)),
      });
    change({ seen: true }, () => markSeen(tmdbId), {
      icon: 'vu',
      text: 'Rangé dans tes films déjà vus',
      undo: back({ seen: false }, () => unmarkSeen(tmdbId)),
    });
  }

  // --- Boxes: ticked one by one on the sheet, told on a single ticket when it closes. ---

  const file = (id: string, inside: boolean) =>
    inside ? addToCollection(id, tmdbId) : removeFromCollection(id, tmdbId);

  function toggleBox(box: CollectionSummary) {
    const now = latest.current;
    if (!now) return;
    const inside = !now.collectionIds.includes(box.id);
    change(
      {
        collectionIds: inside
          ? [...now.collectionIds, box.id]
          : now.collectionIds.filter((id) => id !== box.id),
      },
      () => file(box.id, inside),
    );
    setBoxes(
      (all) =>
        all?.map((b) =>
          b.id !== box.id
            ? b
            : {
                ...b,
                tmdbIds: inside ? [tmdbId, ...b.tmdbIds] : b.tmdbIds.filter((id) => id !== tmdbId),
                previews: inside
                  ? [{ tmdbId, posterPath: now.posterPath }, ...b.previews].slice(0, BOX_PREVIEWS)
                  : b.previews.filter((f) => f.tmdbId !== tmdbId),
              },
        ) ?? null,
    );
  }

  async function createBox(name: string) {
    const box = await createCollection(name);
    setBoxes((all) => [...(all ?? []), box]);
    toggleBox(box);
  }

  /** Once the sheet is closed: what changed since `before`, with « Annuler » for all of it. */
  function tellBoxes(before: string[]) {
    const after = latest.current?.collectionIds ?? before;
    const added = after.filter((id) => !before.includes(id));
    const removed = before.filter((id) => !after.includes(id));
    if (added.length + removed.length === 0) return;
    const nameOf = (id?: string) => boxes?.find((b) => b.id === id)?.name ?? 'ce carton';
    const text =
      removed.length === 0
        ? added.length === 1
          ? `Rangé dans «\u00a0${nameOf(added[0])}\u00a0»`
          : `Rangé dans ${added.length} cartons`
        : added.length === 0
          ? removed.length === 1
            ? `Sorti de «\u00a0${nameOf(removed[0])}\u00a0»`
            : `Sorti de ${removed.length} cartons`
          : 'Changé de carton';
    // After the last request: one refused says why instead.
    void inTurn(async () => {
      if (latest.current?.collectionIds !== after) return;
      setTicket({
        id: Date.now(),
        icon: 'carton',
        text,
        undo: () => {
          const undone = back({ collectionIds: before }, async () => {
            for (const id of added) await file(id, false);
            for (const id of removed) await file(id, true);
          })();
          // Not within the change itself: reading waits for the changes to end.
          void undone.then(() => loadBoxes());
        },
      });
    });
  }

  return {
    film,
    error,
    retry: () => setAttempt((n) => n + 1),
    actionError,
    toggleList,
    toggleSeen,
    boxes,
    boxError,
    toggleBox,
    createBox,
    loadBoxes,
    tellBoxes,
    ticket,
    dropTicket: () => setTicket(null),
  };
}
