import { useState } from 'react';
import { DECADES, DISCOVER_LISTS, type DecadeKey } from '@spinema/shared';
import type { Shelf } from '../lib/films';
import { GENRE_IDS, SHELF_NAMES, decadeName, filterShort } from '../lib/shelves';
import { GenreBar, GenreKeys } from './GenreKeys';
import { Lcd, RemoteShell, RemoteTop, RoundKey } from './RemoteShell';
import { RubberKey, RubberKeys } from './Rubber';

const NONE = { genres: [], decade: null } satisfies Partial<Shelf>;
const TIMES: readonly { key: DecadeKey | null; name: string; spoken: string }[] = [
  { key: null, name: 'Toutes', spoken: 'Toutes les époques' },
  ...DECADES.map(({ key, label }) => ({ key, name: decadeName(key), spoken: label })),
];

/**
 * The remote of an open shelf: which one, from when, and of which genres. TMDB gives the trends as
 * they are: narrowing them changes to « Populaires », and choosing them takes the filters off.
 */
export function ShelfRemote({
  visible,
  shelf,
  onChange,
  onClose,
}: {
  visible: boolean;
  shelf: Shelf;
  onChange: (shelf: Shelf) => void;
  onClose: () => void;
}) {
  const [byGenre, setByGenre] = useState(false);
  const narrow = (patch: Partial<Shelf>) => {
    const next = { ...shelf, ...patch };
    const narrowed = next.genres.length > 0 || next.decade !== null;
    onChange(narrowed && next.list === 'tendances' ? { ...next, list: 'populaires' } : next);
  };
  function close() {
    setByGenre(false);
    onClose();
  }

  return (
    <RemoteShell visible={visible} onClose={close}>
      <RemoteTop
        left={
          <RoundKey
            label="Tout enlever"
            icon="arret"
            red
            onPress={() => onChange({ ...shelf, ...NONE })}
          />
        }
        right={<RoundKey label="Fermer" icon="fermer" onPress={close} />}
      >
        <Lcd big={SHELF_NAMES[shelf.list]} small={filterShort(shelf) || 'Sans filtre'} />
      </RemoteTop>
      {byGenre ? (
        <GenreKeys
          genres={GENRE_IDS}
          chosen={shelf.genres}
          onChange={(genres) => narrow({ genres })}
          onBack={() => setByGenre(false)}
        />
      ) : (
        <>
          <RubberKeys label="Rayon" shown>
            {DISCOVER_LISTS.map((list) => (
              <RubberKey
                key={list}
                label={SHELF_NAMES[list]}
                on={shelf.list === list}
                onPress={() => onChange({ ...shelf, ...(list === 'tendances' && NONE), list })}
              />
            ))}
          </RubberKeys>
          <RubberKeys label="Époque" shown>
            {TIMES.map(({ key, name, spoken }) => (
              <RubberKey
                key={name}
                label={name}
                spoken={spoken}
                perRow={4}
                on={shelf.decade === key}
                onPress={() => narrow({ decade: key })}
              />
            ))}
          </RubberKeys>
          <GenreBar genres={GENRE_IDS} chosen={shelf.genres} onPress={() => setByGenre(true)} />
        </>
      )}
    </RemoteShell>
  );
}
