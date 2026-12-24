import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  CERTIFICATIONS,
  GENRES,
  theme,
  type CollectionSummary,
  type MachineFilm,
} from '@spinema/shared';
import { RUNTIMES, certificationsFor, sourceFilms, type MachineSettings } from '../lib/machine';

const CERT_LABELS: Record<(typeof CERTIFICATIONS)[number], string> = {
  TP: 'TP',
  '10': '-10',
  '12': '-12',
  '16': '-16',
  '18': '-18',
};

/**
 * The remote control (mockup « remote »): where the machine draws from and what it keeps.
 * Each press changes the settings at once; the LCD counts the cassettes left in the machine.
 */
export function Remote({
  visible,
  settings,
  onChange,
  onClose,
  count,
  age,
  films,
  boxes,
}: {
  visible: boolean;
  settings: MachineSettings;
  onChange: (settings: MachineSettings) => void;
  onClose: () => void;
  count: number;
  age: number;
  films: MachineFilm[];
  boxes: CollectionSummary[];
}) {
  const allowed = certificationsFor(age);
  const set = (patch: Partial<MachineSettings>) => onChange({ ...settings, ...patch });
  const toggle = <T,>(list: T[], item: T) =>
    list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
  // Only the genres of the films in the chosen source, most common first.
  const counts = new Map<number, number>();
  for (const film of sourceFilms(films, settings.source))
    for (const g of film.genres) if (GENRES[g]) counts.set(g, (counts.get(g) ?? 0) + 1);
  const genres = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([g]) => g);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      {/* Touching outside puts the remote down; TalkBack uses the key at the bottom instead. */}
      <Pressable style={styles.veil} onPress={onClose} importantForAccessibility="no">
        <View style={styles.remote} onStartShouldSetResponder={() => true} accessibilityViewIsModal>
          <ScrollView contentContainerStyle={styles.inner}>
            <Text style={styles.lcd} accessibilityLiveRegion="polite">
              {String(count).padStart(2, '0')} K7 dans la machine
            </Text>

            <Group title="Piocher dans">
              <RemoteKey
                kind="radio"
                label="mon « À voir »"
                on={settings.source.kind === 'a-voir'}
                onPress={() => set({ source: { kind: 'a-voir' } })}
              />
              {boxes.map((box) => (
                <RemoteKey
                  key={box.id}
                  kind="radio"
                  label={box.name}
                  on={settings.source.kind === 'carton' && settings.source.id === box.id}
                  onPress={() => set({ source: { kind: 'carton', id: box.id } })}
                />
              ))}
            </Group>

            <Group title="Classification">
              {CERTIFICATIONS.map((cert) =>
                allowed.includes(cert) ? (
                  <RemoteKey
                    key={cert}
                    kind="checkbox"
                    label={CERT_LABELS[cert]}
                    on={settings.certifications.includes(cert)}
                    onPress={() => set({ certifications: toggle(settings.certifications, cert) })}
                  />
                ) : (
                  <RemoteKey
                    key={cert}
                    kind="checkbox"
                    label={CERT_LABELS[cert]}
                    locked
                    a11y={`${CERT_LABELS[cert]}, bloqué par ton âge`}
                  />
                ),
              )}
            </Group>

            <Group title="Durée max">
              {RUNTIMES.map(([value, label]) => (
                <RemoteKey
                  key={label}
                  kind="radio"
                  label={label}
                  on={settings.maxRuntime === value}
                  onPress={() => set({ maxRuntime: value })}
                />
              ))}
            </Group>

            {genres.length > 0 ? (
              <Group title="Genres">
                <RemoteKey
                  kind="checkbox"
                  label="tous"
                  on={settings.genres.length === 0}
                  onPress={() => set({ genres: [] })}
                />
                {genres.map((g) => (
                  <RemoteKey
                    key={g}
                    kind="checkbox"
                    label={GENRES[g] as string}
                    on={settings.genres.includes(g)}
                    onPress={() => set({ genres: toggle(settings.genres, g) })}
                  />
                ))}
              </Group>
            ) : null}

            <Group title="Déjà vus">
              <RemoteKey
                kind="switch"
                label="inclure les films que j’ai vus"
                on={settings.includeSeen}
                onPress={() => set({ includeSeen: !settings.includeSeen })}
              />
            </Group>

            <Pressable accessibilityRole="button" onPress={onClose} style={styles.closeKey}>
              <Text style={styles.closeText}>Reposer la télécommande</Text>
            </Pressable>
          </ScrollView>
        </View>
      </Pressable>
    </Modal>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.group} accessibilityRole="none">
      <Text style={styles.print} accessibilityRole="header">
        {title}
      </Text>
      <View style={styles.keys}>{children}</View>
    </View>
  );
}

function RemoteKey({
  label,
  kind,
  on = false,
  locked = false,
  a11y,
  onPress,
}: {
  label: string;
  /** One among several (radio), several at once (checkbox), or on/off (switch). */
  kind: 'radio' | 'checkbox' | 'switch';
  on?: boolean;
  locked?: boolean;
  a11y?: string;
  onPress?: () => void;
}) {
  return (
    <Pressable
      accessibilityRole={kind}
      accessibilityLabel={a11y ?? label}
      accessibilityState={{ checked: on, disabled: locked }}
      disabled={locked}
      onPress={onPress}
      style={[styles.key, on && styles.keyOn, locked && styles.keyLocked]}
    >
      <Text style={[styles.keyText, on && styles.keyTextOn, locked && styles.keyTextLocked]}>
        {label}
      </Text>
    </Pressable>
  );
}

const c = theme.colors;
const styles = StyleSheet.create({
  veil: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.55)', justifyContent: 'flex-end' },
  remote: {
    alignSelf: 'center',
    width: '88%',
    maxWidth: 360,
    maxHeight: '86%',
    backgroundColor: '#262220',
    borderTopLeftRadius: 34,
    borderTopRightRadius: 34,
    elevation: 16,
  },
  inner: { padding: 20, paddingBottom: 32, gap: 16 },
  lcd: {
    alignSelf: 'stretch',
    textAlign: 'center',
    fontFamily: theme.fonts.led,
    fontSize: 16,
    color: c.led,
    backgroundColor: c.ledFond,
    paddingVertical: 9,
    borderRadius: 2,
  },
  group: { gap: 7 },
  print: {
    fontFamily: theme.fonts.texteFort,
    fontSize: 15,
    color: '#B6AEA6',
    textAlign: 'center',
  },
  keys: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center' },
  key: {
    minHeight: theme.touche.zoneMin,
    minWidth: 52,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: '#3C3734',
    borderBottomWidth: 4,
    borderBottomColor: '#0E0C0B',
  },
  keyOn: { backgroundColor: c.etiquette, borderBottomColor: '#9C8F72' },
  keyLocked: { opacity: 0.45 },
  keyText: { fontFamily: theme.fonts.texteFort, fontSize: 16, color: c.etiquette },
  keyTextOn: { color: c.feutre },
  keyTextLocked: { textDecorationLine: 'line-through' },
  closeKey: {
    alignSelf: 'center',
    minHeight: theme.touche.zoneMin,
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  closeText: { fontFamily: theme.fonts.main, fontSize: 20, color: c.etiquette },
});
