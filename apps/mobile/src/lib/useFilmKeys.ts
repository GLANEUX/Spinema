import { useCallback, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { BOX_PREVIEWS, type CollectionSummary, type Film } from '@spinema/shared';
import type { TicketMessage } from '../components/Ticket';
import {
  addToCollection,
  addToMyList,
  createCollection,
  getCollections,
  inTurn,
  markSeen,
  messageOf,
  removeFromCollection,
  removeFromMyList,
  unmarkSeen,
} from './films';

type Said = Omit<TicketMessage, 'id'>;

/** Where a film stands among mine. */
type Place = Pick<Film, 'inMyList' | 'seen' | 'collectionIds'> & {
  /** Unknown to the machine. */
  addedAt?: string | null;
  liked?: boolean | null;
};
type Placed = Place & Pick<Film, 'tmdbId' | 'posterPath'>;

/** « C'est noté »: « Pour toi » follows. */
export const NOTED = (liked: boolean): Said =>
  liked
    ? { icon: 'aime', text: 'C’est noté : plus de films comme ça' }
    : { icon: 'pasaime', text: 'C’est noté : moins de films comme ça' };

/**
 * What one does with the film on show: « À voir », « Je l'ai vu », the boxes. Each change shows
 * at once, then goes to the API; done, a ticket says it and can undo it; refused, the film goes
 * back to what it was and the page says why.
 */
export function useFilmKeys<F extends Placed>() {
  const [film, setFilm] = useState<F | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [boxes, setBoxes] = useState<CollectionSummary[] | null>(null);
  const [boxError, setBoxError] = useState<string | null>(null);
  const [ticket, setTicket] = useState<TicketMessage | null>(null);
  // The film as last changed: « Annuler » is pressed long after its key was drawn.
  const latest = useRef<F | null>(null);

  const update = (next: F | null) => {
    latest.current = next;
    setFilm(next);
  };

  /** Puts a film on show, or none: what was said about the one before goes with it. */
  const show = useCallback((next: F | null) => {
    if (next?.tmdbId !== latest.current?.tmdbId) {
      setTicket(null);
      setError(null);
    }
    update(next);
  }, []);

  const loadBoxes = useCallback(async (signal?: AbortSignal) => {
    try {
      setBoxes(await getCollections(signal));
      setBoxError(null);
    } catch (e) {
      if (!signal?.aborted) setBoxError(messageOf(e));
    }
  }, []);

  const tell = (said: Said) => setTicket({ ...said, id: Date.now() });

  /** Applies `patch` now and `work` in turn: two quick presses never cross on the way. */
  async function change(patch: Partial<Place>, work: () => Promise<unknown>, said?: Said) {
    const before = latest.current;
    if (!before) return;
    /** Another film may have taken its place meanwhile. */
    const still = () => latest.current?.tmdbId === before.tmdbId;
    setError(null);
    update({ ...before, ...patch });
    try {
      await inTurn(work);
      if (said && still()) tell(said);
    } catch (e) {
      if (still()) {
        const undone = Object.fromEntries(
          Object.keys(patch).map((key) => [key, before[key as keyof Place]]),
        );
        update({ ...(latest.current as F), ...undone });
        setTicket(null);
      }
      setError(messageOf(e));
    }
  }

  /** « Annuler » on the ticket. */
  const undoing = (work: () => Promise<void>) => (): Promise<void> => {
    setTicket(null);
    AccessibilityInfo.announceForAccessibility('Annulé');
    return work();
  };
  const back = (patch: Partial<Place>, work: () => Promise<unknown>) =>
    undoing(() => change(patch, work));

  function toggleList() {
    const now = latest.current;
    if (!now) return;
    const { tmdbId, inMyList, seen, addedAt, liked } = now;
    if (inMyList && !seen)
      return change({ inMyList: false, addedAt: null }, () => removeFromMyList(tmdbId), {
        icon: 'avoir',
        text: 'Retiré de tes films à voir',
        undo: back({ inMyList, addedAt }, () => addToMyList(tmdbId)),
      });
    // A film already seen goes back among those to see: it is one or the other.
    change(
      {
        inMyList: true,
        seen: false,
        liked: null,
        addedAt: addedAt ?? new Date().toISOString(),
      },
      async () => {
        if (!inMyList) await addToMyList(tmdbId);
        if (seen) await unmarkSeen(tmdbId);
      },
      {
        icon: 'avoir',
        text: seen ? 'Remis dans tes films à voir' : 'Ajouté à tes films à voir',
        undo: back({ inMyList, seen, addedAt, liked }, async () => {
          if (seen) await markSeen(tmdbId, liked);
          if (!inMyList) await removeFromMyList(tmdbId);
        }),
      },
    );
  }

  function toggleSeen() {
    const now = latest.current;
    if (!now) return;
    const { tmdbId, liked } = now;
    if (now.seen)
      return change({ seen: false, liked: null }, () => unmarkSeen(tmdbId), {
        icon: 'vu',
        text: now.inMyList ? 'Remis dans tes films à voir' : 'Retiré de tes films déjà vus',
        undo: back({ seen: true, liked }, () => markSeen(tmdbId, liked)),
      });
    change({ seen: true }, () => markSeen(tmdbId), {
      icon: 'vu',
      text: 'Rangé dans tes films déjà vus',
      undo: back({ seen: false, liked: null }, () => unmarkSeen(tmdbId)),
      onOpinion: rate,
    });
  }

  /** « J'ai aimé » or « Pas pour moi »; the same again takes it back. */
  function rate(liked: boolean) {
    const now = latest.current;
    if (!now) return;
    const { tmdbId } = now;
    const was = now.liked ?? null;
    const next = was === liked ? null : liked;
    change({ liked: next }, () => markSeen(tmdbId, next), {
      ...(next === null ? { icon: 'vu', text: 'C’est oublié' } : NOTED(next)),
      undo: back({ liked: was }, () => markSeen(tmdbId, was)),
    });
  }

  // --- Boxes: ticked one by one on the sheet, told on a single ticket when it closes. ---

  const file = (id: string, tmdbId: number, inside: boolean) =>
    inside ? addToCollection(id, tmdbId) : removeFromCollection(id, tmdbId);

  function toggleBox(box: CollectionSummary) {
    const now = latest.current;
    if (!now) return;
    const { tmdbId, posterPath } = now;
    const inside = !now.collectionIds.includes(box.id);
    change(
      {
        collectionIds: inside
          ? [...now.collectionIds, box.id]
          : now.collectionIds.filter((id) => id !== box.id),
      },
      () => file(box.id, tmdbId, inside),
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
                  ? [{ tmdbId, posterPath }, ...b.previews].slice(0, BOX_PREVIEWS)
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
    const now = latest.current;
    if (!now) return;
    const { tmdbId, collectionIds: after } = now;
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
      tell({
        icon: 'carton',
        text,
        undo: () => {
          const undone = back({ collectionIds: before }, async () => {
            for (const id of added) await file(id, tmdbId, false);
            for (const id of removed) await file(id, tmdbId, true);
          })();
          // Not within the change itself: reading waits for the changes to end.
          void undone.then(() => loadBoxes());
        },
      });
    });
  }

  return {
    film,
    show,
    error,
    setError,
    toggleList,
    toggleSeen,
    rate,
    boxes,
    boxError,
    toggleBox,
    createBox,
    loadBoxes,
    tellBoxes,
    ticket,
    tell,
    undoing,
    dropTicket: () => setTicket(null),
  };
}
