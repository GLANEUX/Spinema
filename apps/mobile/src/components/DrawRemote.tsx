import { useState } from 'react';
import {
  CERTIFICATIONS,
  DISCOVER_LISTS,
  GENRES,
  type Certification,
  type DiscoverList,
} from '@spinema/shared';
import { filmCount, listOf } from '../lib/format';
import { NO_FILTER, RUNTIMES, highestFor, isLocked, type MachineSettings } from '../lib/machine';
import { certificationLabel } from './CertBadge';
import { Lcd, RemoteShell, RemoteTop, RoundKey } from './RemoteShell';
import { Rocker, RubberBar, RubberKey, RubberKeys } from './Rubber';

export const LIST_LABELS: Record<DiscoverList, string> = {
  tendances: 'Tendances',
  populaires: 'Populaires',
  'mieux-notes': 'Mieux notés',
};
const short = (c: Certification) => (c === 'TP' ? 'TP' : `-${c}`);

/**
 * The remote of the machine: which films stay in it. Each press counts them again at once; the
 * genres have their own set of keys, behind a long one.
 */
export function DrawRemote({
  visible,
  settings,
  onChange,
  onClose,
  count,
  age,
  genres,
}: {
  visible: boolean;
  settings: MachineSettings;
  onChange: (patch: Partial<MachineSettings>) => void;
  onClose: () => void;
  /** Films in the machine. */
  count: number;
  age: number;
  /** The genres one may ask for. */
  genres: number[];
}) {
  const [byGenre, setByGenre] = useState(false);
  const { source, list, maxRuntime, maxCertification } = settings;
  const surprising = source.kind === 'surprise';
  const named = genres
    .map((id) => ({ id, name: GENRES[id] as string }))
    .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  const chosen = named.filter(({ id }) => settings.genres.includes(id));

  function close() {
    setByGenre(false);
    onClose();
  }
  const toggleGenre = (id: number) =>
    onChange({
      genres: settings.genres.includes(id)
        ? settings.genres.filter((g) => g !== id)
        : [...settings.genres, id],
    });

  return (
    <RemoteShell visible={visible} onClose={close}>
      <RemoteTop
        left={
          <RoundKey label="Tout enlever" icon="arret" red onPress={() => onChange(NO_FILTER)} />
        }
        right={<RoundKey label="Fermer" icon="fermer" onPress={close} />}
      >
        {surprising ? (
          <Lcd big="Surprise" small={LIST_LABELS[list]} />
        ) : (
          <Lcd big={filmCount(count)} small={count > 1 ? 'prêts' : count === 1 ? 'prêt' : 'ici'} />
        )}
      </RemoteTop>

      {byGenre ? (
        <>
          <RubberKeys label="Genres, un ou plusieurs" shown choice={false}>
            <RubberKey
              kind="checkbox"
              label="Tous"
              perRow={2}
              on={chosen.length === 0}
              onPress={() => onChange({ genres: [] })}
            />
            {named.map(({ id, name }) => (
              <RubberKey
                key={id}
                kind="checkbox"
                label={name}
                perRow={2}
                on={settings.genres.includes(id)}
                onPress={() => toggleGenre(id)}
              />
            ))}
          </RubberKeys>
          <RubberBar label="Retour aux réglages" icon="retour" onPress={() => setByGenre(false)} />
        </>
      ) : (
        <>
          {surprising ? (
            <RubberKeys label="Rayon" shown>
              {DISCOVER_LISTS.map((key) => (
                <RubberKey
                  key={key}
                  label={LIST_LABELS[key]}
                  perRow={2}
                  on={list === key}
                  onPress={() => onChange({ list: key })}
                />
              ))}
            </RubberKeys>
          ) : null}
          <RubberKeys label="Durée maximum" shown>
            {RUNTIMES.map(([value, label]) => (
              <RubberKey
                key={label}
                label={label}
                perRow={4}
                on={maxRuntime === value}
                onPress={() => onChange({ maxRuntime: value })}
              />
            ))}
          </RubberKeys>
          <RubberKeys label="Classification maximum" shown>
            {CERTIFICATIONS.map((c) => {
              const locked = isLocked(c, age);
              return (
                <RubberKey
                  key={c}
                  label={short(c)}
                  spoken={certificationLabel(c) + (locked ? ', bloqué par ton âge' : '')}
                  perRow={5}
                  locked={locked}
                  on={c === highestFor(age, maxCertification)}
                  onPress={() => onChange({ maxCertification: c })}
                />
              );
            })}
          </RubberKeys>
          <RubberBar
            label={
              chosen.length === 0
                ? 'Genres : tous'
                : `Genres : ${listOf(chosen.map((g) => g.name.toLocaleLowerCase('fr')))}`
            }
            icon="genre"
            opens
            lit={chosen.length > 0}
            onPress={() => setByGenre(true)}
          />
          {source.kind === 'a-voir' || source.kind === 'carton' ? (
            <Rocker
              label="Films déjà vus"
              shown
              sides={['Sans', 'Avec']}
              second={settings.includeSeen}
              onChange={(includeSeen) => onChange({ includeSeen })}
            />
          ) : null}
        </>
      )}
    </RemoteShell>
  );
}
