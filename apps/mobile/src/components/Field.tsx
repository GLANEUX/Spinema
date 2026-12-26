import { forwardRef, useState, type ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type TextInputInstance,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { theme } from '@spinema/shared';
import { Icon } from './Icon';
import { Text } from './Text';

/**
 * Labelled input written on a memo. The label is a sentence (no small capitals, see the charte).
 * Under the field: the error if there is one, otherwise the hint. A check mark inside the field
 * says it is right; for a password, « Voir » inside the field shows it. On the wall, it is
 * bigger, and that line is said by its colour and its icon too.
 */
export const Field = forwardRef<
  TextInputInstance,
  {
    label: string;
    error?: string;
    /** Help shown under the field while there is no error. */
    hint?: ReactNode;
    /** The value is valid: a check mark appears in the field. */
    ok?: boolean;
    secret?: boolean;
    containerStyle?: StyleProp<ViewStyle>;
    on?: 'paper' | 'wall';
  } & Omit<TextInputProps, 'secureTextEntry'>
>(function Field(
  { label, error, hint, ok = false, secret = false, containerStyle, on = 'paper', ...input },
  ref,
) {
  const [hidden, setHidden] = useState(true);
  const wall = on === 'wall';
  const right = ok && !error;
  // On the wall, the check mark is under the field.
  const showCheck = right && !wall;
  return (
    <View style={[styles.field, containerStyle]}>
      {/* TalkBack reads it with the field, not twice. */}
      <Text style={wall ? wallField.label : styles.label} importantForAccessibility="no">
        {label}
      </Text>
      <View style={styles.row}>
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          accessibilityHint={error}
          placeholderTextColor="#6B6358"
          autoCorrect={false}
          {...input}
          secureTextEntry={secret && hidden}
          style={[
            styles.input,
            (secret || showCheck) && styles.withIcon,
            secret && showCheck && styles.withTwoIcons,
            wall && wallField.input,
            error ? (wall ? wallField.error : styles.inputError) : null,
            right ? (wall ? wallField.ok : styles.inputOk) : null,
            input.style,
          ]}
        />
        <View style={styles.icons} pointerEvents="box-none">
          {showCheck && (
            <View style={styles.check} accessible accessibilityLabel="Valide">
              <Icon name="ok" size={22} color={OK} />
            </View>
          )}
          {secret && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={hidden ? 'Voir le mot de passe' : 'Cacher le mot de passe'}
              onPress={() => setHidden((h) => !h)}
              hitSlop={4}
              style={styles.eye}
            >
              <Text style={styles.eyeText}>{hidden ? 'Voir' : 'Cacher'}</Text>
            </Pressable>
          )}
        </View>
      </View>
      {wall ? (
        <WallLine error={error} hint={hint} ok={right} />
      ) : error ? (
        <Text style={styles.error} accessibilityRole="alert">
          {error}
        </Text>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  );
});

/** Under a field on the wall: its error, or its hint, told by a colour and an icon too. */
export function WallLine({
  error,
  hint,
  ok = false,
}: {
  error?: string;
  hint?: ReactNode;
  ok?: boolean;
}) {
  if (!error && !hint) return null;
  const right = ok && !error;
  return (
    <View style={styles.wallLine}>
      {error || right ? (
        <Icon name={error ? 'alerte' : 'ok'} size={20} color={error ? WALL_ERROR : WALL_OK} />
      ) : null}
      <Text
        style={[styles.wallHint, right && { color: WALL_OK }, error ? { color: WALL_ERROR } : null]}
        accessibilityRole={error ? 'alert' : undefined}
      >
        {error ?? hint}
      </Text>
    </View>
  );
}

const c = theme.colors;
const OK = '#2F5F5C';
const ERROR = '#9B2C22';
const WALL_OK = '#BFE3DF';
const WALL_ERROR = '#FFB9AB';
/** What a field looks like on the wall, whatever is typed in it. */
export const wallField = StyleSheet.create({
  label: { fontFamily: theme.fonts.texteFort, fontSize: 17, color: c.etiquette },
  input: {
    minHeight: 58,
    borderWidth: 3,
    borderColor: c.etiquette,
    borderRadius: 7,
    backgroundColor: c.papier,
    fontSize: 19,
  },
  ok: { borderColor: '#8FC1BD' },
  error: { borderColor: '#FF9C8A' },
});
const styles = StyleSheet.create({
  field: { gap: 4 },
  label: { fontFamily: theme.fonts.main, fontSize: 20, color: c.feutre },
  row: { justifyContent: 'center' },
  input: {
    minHeight: theme.touche.zoneMin,
    borderWidth: 2,
    borderColor: c.feutre,
    borderRadius: 4,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    fontFamily: theme.fonts.texte,
    fontSize: 16,
    color: c.feutre,
  },
  withIcon: { paddingRight: 72 },
  withTwoIcons: { paddingRight: 104 },
  inputError: { borderColor: ERROR },
  inputOk: { borderColor: OK },
  wallLine: { flexDirection: 'row', gap: 8, paddingTop: 2 },
  wallHint: {
    flex: 1,
    fontFamily: theme.fonts.texte,
    fontSize: 16,
    lineHeight: 22,
    color: '#E6DACB',
  },
  icons: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
  },
  check: { marginRight: 8 },
  eyeText: {
    fontFamily: theme.fonts.texteFort,
    fontSize: 15,
    color: c.feutre,
    textDecorationLine: 'underline',
  },
  eye: {
    minHeight: theme.touche.zoneMin,
    minWidth: 64,
    alignItems: 'center',
    justifyContent: 'center',
  },
  error: { fontFamily: theme.fonts.texteFort, fontSize: 15, color: ERROR },
  hint: { fontFamily: theme.fonts.texte, fontSize: 15, lineHeight: 20, color: '#4A443C' },
});
