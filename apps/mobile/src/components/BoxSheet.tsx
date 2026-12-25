import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { theme, type CollectionSummary } from '@spinema/shared';
import { BoxRow } from './BoxRow';
import { CartonForm } from './CartonForm';
import { Icon } from './Icon';
import { Key } from './Key';
import { Note } from './Memo';
import { Sheet, SheetText } from './Sheet';
import { Text } from './Text';

/**
 * « Dans quel carton ? », over the film's page: each touch files the film or takes it out at
 * once, so closing the sheet any way loses nothing.
 */
export function BoxSheet({
  visible,
  boxes,
  inside,
  error,
  onToggle,
  onCreate,
  onClose,
}: {
  visible: boolean;
  /** null while they load. */
  boxes: CollectionSummary[] | null;
  /** Ids of the boxes holding the film. */
  inside: string[];
  error: string | null;
  onToggle: (box: CollectionSummary) => void;
  /** Makes the box and files the film in it; a rejection shows on the memo. */
  onCreate: (name: string) => Promise<void>;
  onClose: () => void;
}) {
  const [naming, setNaming] = useState(false);
  const close = () => {
    setNaming(false);
    onClose();
  };
  return (
    <Sheet visible={visible} title="Dans quel carton ?" onClose={close}>
      {error ? (
        <Note tone="error" on="wall">
          {error}
        </Note>
      ) : null}
      {boxes === null && !error ? <SheetText>Je sors les cartons…</SheetText> : null}
      {boxes?.length === 0 && !naming ? (
        <SheetText>
          Tu n’as pas encore de carton. Le premier peut s’appeler « Soirée doudou ».
        </SheetText>
      ) : null}
      {boxes?.map((box) => (
        <BoxRow
          key={box.id}
          kind="checkbox"
          name={box.name}
          count={box.tmdbIds.length}
          previews={box.previews}
          on={inside.includes(box.id)}
          onPress={() => onToggle(box)}
        />
      ))}
      {naming ? (
        <CartonForm
          title="Nouveau carton"
          submitLabel="Créer et ranger"
          onSubmit={async (name) => {
            await onCreate(name);
            setNaming(false);
          }}
          onCancel={() => setNaming(false)}
        />
      ) : (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Nouveau carton"
            onPress={() => setNaming(true)}
            style={styles.new}
          >
            <Icon name="plus" size={24} />
            <Text style={styles.newText}>Nouveau carton</Text>
          </Pressable>
          <Key label="C’est bon" onPress={close} />
        </>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  new: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 13,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#A9927D',
    marginBottom: 5,
  },
  newText: { fontFamily: theme.fonts.texteFort, fontSize: 17, color: theme.colors.etiquette },
});
