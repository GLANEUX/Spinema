import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  CRITERIA,
  CRITERION_LABELS,
  type AutoBox,
  type CollectionSummary,
  type Criterion,
} from '@spinema/shared';
import type { Source } from '../lib/machine';
import { BoxRow } from './BoxRow';
import { Chips } from './Chips';
import { BOX_SIDES, Segment } from './Segment';
import { Sheet, SheetText } from './Sheet';

/** « Dans quel carton ? »: one of mine, or one of the automatic ones. The touch chooses it. */
export function BoxPicker({
  visible,
  boxes,
  automatic,
  source,
  onPick,
  onClose,
}: {
  visible: boolean;
  boxes: CollectionSummary[];
  automatic: AutoBox[];
  source: Source;
  onPick: (source: Source) => void;
  onClose: () => void;
}) {
  const chosen = source.kind === 'auto' ? automatic.find((b) => b.key === source.key) : undefined;
  const [side, setSide] = useState<(typeof BOX_SIDES)[number]['key'] | null>(null);
  const [criterion, setCriterion] = useState<Criterion | null>(null);
  // Until another side is touched: where the chosen box is, or where there are boxes.
  const shown = side ?? (chosen || boxes.length === 0 ? 'automatiques' : 'mes-cartons');
  const by = criterion ?? chosen?.criterion ?? 'genre';
  const criteria = CRITERIA.filter((c) => automatic.some((b) => b.criterion === c));

  function close() {
    setSide(null);
    setCriterion(null);
    onClose();
  }
  function pick(next: Source) {
    onPick(next);
    close();
  }

  return (
    <Sheet visible={visible} title="Dans quel carton ?" cross onClose={close}>
      <Segment label="Quels cartons" options={BOX_SIDES} value={shown} onChange={setSide} />
      {shown === 'mes-cartons' ? (
        boxes.length === 0 ? (
          <SheetText>
            Tu n’as pas encore de carton à toi. Tu peux en faire un dans « Catégories ».
          </SheetText>
        ) : (
          boxes.map((box) => (
            <BoxRow
              key={box.id}
              kind="radio"
              name={box.name}
              count={box.tmdbIds.length}
              previews={box.previews}
              on={source.kind === 'carton' && source.id === box.id}
              onPress={() => pick({ kind: 'carton', id: box.id })}
            />
          ))
        )
      ) : automatic.length === 0 ? (
        <SheetText>Ajoute des films à voir : je les classe ici tout seul.</SheetText>
      ) : (
        <>
          <View style={styles.wide}>
            <Chips
              label="Rangés par"
              options={criteria.map((c) => ({ key: c, label: CRITERION_LABELS[c] }))}
              value={by}
              onChange={setCriterion}
            />
          </View>
          {automatic
            .filter((box) => box.criterion === by)
            .map((box) => (
              <BoxRow
                key={box.key}
                kind="radio"
                name={box.label}
                count={box.tmdbIds.length}
                previews={box.previews}
                on={box === chosen}
                onPress={() => pick({ kind: 'auto', key: box.key })}
              />
            ))}
        </>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  /** The chips slide from one edge of the sheet to the other. */
  wide: { marginHorizontal: -16 },
});
