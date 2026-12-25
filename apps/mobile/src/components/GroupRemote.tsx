import { CRITERION_LABELS, type Criterion } from '@spinema/shared';
import { Lcd, RemoteShell, RemoteTop, RoundKey } from './RemoteShell';
import { RubberKey, RubberKeys } from './Rubber';
import type { IconName } from './icons';

/** The keys of the remote, in the order of the mockup: the most used first. */
const KEYS: readonly (readonly [Criterion, IconName])[] = [
  ['genre', 'genre'],
  ['type', 'type'],
  ['duree', 'duree'],
  ['epoque', 'oublie'],
  ['langue', 'langue'],
  ['note', 'note'],
  ['realisateur', 'realisateur'],
  ['classification', 'age'],
];

/** The remote that says how the automatic boxes are made: each press makes them again at once. */
export function GroupRemote({
  visible,
  value,
  onChange,
  onClose,
}: {
  visible: boolean;
  value: Criterion;
  onChange: (criterion: Criterion) => void;
  onClose: () => void;
}) {
  return (
    <RemoteShell visible={visible} onClose={onClose}>
      <RemoteTop right={<RoundKey label="Fermer" icon="fermer" onPress={onClose} />}>
        <Lcd big="Ranger par" small={CRITERION_LABELS[value]} />
      </RemoteTop>
      <RubberKeys label="Ranger par">
        {KEYS.map(([criterion, icon], i) => (
          <RubberKey
            key={criterion}
            label={CRITERION_LABELS[criterion]}
            icon={icon}
            perRow={i > 5 ? 2 : 3}
            on={value === criterion}
            onPress={() => onChange(criterion)}
          />
        ))}
      </RubberKeys>
    </RemoteShell>
  );
}
