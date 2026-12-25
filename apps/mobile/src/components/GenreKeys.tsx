import { GENRES } from '@spinema/shared';
import { listOf } from '../lib/format';
import { byName, genreNames } from '../lib/shelves';
import { RubberBar, RubberKey, RubberKeys } from './Rubber';

/** The genres of a remote, one or several, on a set of keys of their own. */
export function GenreKeys({
  genres,
  chosen,
  onChange,
  onBack,
}: {
  /** Those one may ask for. */
  genres: number[];
  chosen: number[];
  onChange: (chosen: number[]) => void;
  onBack: () => void;
}) {
  const there = byName(genres);
  return (
    <>
      <RubberKeys label="Genres, un ou plusieurs" shown choice={false}>
        <RubberKey
          kind="checkbox"
          label="Tous"
          perRow={2}
          on={!there.some((id) => chosen.includes(id))}
          onPress={() => onChange([])}
        />
        {there.map((id) => (
          <RubberKey
            key={id}
            kind="checkbox"
            label={GENRES[id] as string}
            perRow={2}
            on={chosen.includes(id)}
            onPress={() =>
              onChange(chosen.includes(id) ? chosen.filter((g) => g !== id) : [...chosen, id])
            }
          />
        ))}
      </RubberKeys>
      <RubberBar label="Retour aux réglages" icon="retour" onPress={onBack} />
    </>
  );
}

/** The long key that leads to them, and says which are chosen. */
export function GenreBar({
  genres,
  chosen,
  onPress,
}: {
  genres: number[];
  chosen: number[];
  onPress: () => void;
}) {
  const names = genreNames(genres.filter((id) => chosen.includes(id)));
  return (
    <RubberBar
      label={names.length === 0 ? 'Genres : tous' : `Genres : ${listOf(names)}`}
      icon="genre"
      opens
      lit={names.length > 0}
      onPress={onPress}
    />
  );
}
