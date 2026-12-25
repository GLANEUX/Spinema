import { SORT_KEYS, SORTS, type Sort, type Sorts } from '../lib/sort';
import { Lcd, RemoteShell, RemoteTop, RoundKey } from './RemoteShell';
import { Rocker, RubberKey, RubberKeys } from './Rubber';

/**
 * The remote that sorts a list of films: rubber keys and a rocker for the order. Each press sorts
 * at once, the list shows above; the LCD says where things are.
 */
export function SortRemote({
  visible,
  sort,
  sorts = SORTS,
  onChange,
  onClose,
}: {
  visible: boolean;
  sort: Sort | null;
  sorts?: Sorts;
  onChange: (sort: Sort | null) => void;
  onClose: () => void;
}) {
  // Without a sort, the list runs from the last added: the LCD says so, no key is down.
  const current = sorts[sort?.key ?? 'ajout'];
  return (
    <RemoteShell visible={visible} onClose={onClose}>
      <RemoteTop
        left={<RoundKey label="Sans tri" icon="arret" red onPress={() => onChange(null)} />}
        right={<RoundKey label="Fermer" icon="fermer" onPress={onClose} />}
      >
        <Lcd
          big={sort ? current.label : 'Sans tri'}
          small={current.orders[sort?.reversed ? 1 : 0]}
        />
      </RemoteTop>

      <RubberKeys label="Trier par">
        {SORT_KEYS.map((key, i) => (
          <RubberKey
            key={key}
            label={sorts[key].label}
            icon={sorts[key].icon}
            perRow={i > 2 ? 2 : 3}
            on={sort?.key === key}
            onPress={() => onChange({ key, reversed: false })}
          />
        ))}
      </RubberKeys>

      <Rocker
        label="Dans quel ordre"
        sides={current.orders}
        second={sort?.reversed ?? false}
        onChange={(reversed) => onChange({ key: sort?.key ?? 'ajout', reversed })}
      />
    </RemoteShell>
  );
}
