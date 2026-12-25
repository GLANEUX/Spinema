import { useState } from 'react';
import { CERTIFICATIONS, SURPRISE_LISTS, type Certification } from '@spinema/shared';
import { filmCount } from '../lib/format';
import { NO_FILTER, RUNTIMES, highestFor, isLocked, type MachineSettings } from '../lib/machine';
import { SHELF_NAMES } from '../lib/shelves';
import { certificationLabel } from './CertBadge';
import { GenreBar, GenreKeys } from './GenreKeys';
import { Lcd, RemoteShell, RemoteTop, RoundKey } from './RemoteShell';
import { Rocker, RubberKey, RubberKeys } from './Rubber';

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

  function close() {
    setByGenre(false);
    onClose();
  }

  return (
    <RemoteShell visible={visible} onClose={close}>
      <RemoteTop
        left={
          <RoundKey label="Tout enlever" icon="arret" red onPress={() => onChange(NO_FILTER)} />
        }
        right={<RoundKey label="Fermer" icon="fermer" onPress={close} />}
      >
        {surprising ? (
          <Lcd big="Surprise" small={SHELF_NAMES[list]} />
        ) : (
          <Lcd big={filmCount(count)} small={count > 1 ? 'prêts' : count === 1 ? 'prêt' : 'ici'} />
        )}
      </RemoteTop>

      {byGenre ? (
        <GenreKeys
          genres={genres}
          chosen={settings.genres}
          onChange={(chosen) => onChange({ genres: chosen })}
          onBack={() => setByGenre(false)}
        />
      ) : (
        <>
          {surprising ? (
            <RubberKeys label="Rayon" shown>
              {SURPRISE_LISTS.map((key) => (
                <RubberKey
                  key={key}
                  label={SHELF_NAMES[key]}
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
          <GenreBar genres={genres} chosen={settings.genres} onPress={() => setByGenre(true)} />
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
