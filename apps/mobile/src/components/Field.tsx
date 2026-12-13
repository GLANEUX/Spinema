import { forwardRef, useState, type ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputInstance,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { theme } from '@spinema/shared';

/**
 * Labelled input written on a memo. The label is a sentence (no small capitals, see the charte).
 * Under the field: the error if there is one, otherwise the hint. A check mark inside the field
 * says it is right; for a password, the eye inside the field shows or hides it.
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
  } & Omit<TextInputProps, 'secureTextEntry'>
>(function Field(
  { label, error, hint, ok = false, secret = false, containerStyle, ...input },
  ref,
) {
  const [hidden, setHidden] = useState(true);
  const showCheck = ok && !error;
  return (
    <View style={[styles.field, containerStyle]}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.row}>
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          accessibilityHint={error}
          placeholderTextColor="#8A8174"
          autoCorrect={false}
          {...input}
          secureTextEntry={secret && hidden}
          style={[
            styles.input,
            (secret || showCheck) && styles.withIcon,
            secret && showCheck && styles.withTwoIcons,
            error ? styles.inputError : null,
            showCheck ? styles.inputOk : null,
            input.style,
          ]}
        />
        <View style={styles.icons} pointerEvents="box-none">
          {showCheck && (
            <Ionicons
              name="checkmark-circle"
              size={22}
              color={OK}
              accessibilityLabel="Valide"
              style={styles.check}
            />
          )}
          {secret && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={hidden ? 'Afficher le mot de passe' : 'Masquer le mot de passe'}
              onPress={() => setHidden((h) => !h)}
              hitSlop={4}
              style={styles.eye}
            >
              <Ionicons name={hidden ? 'eye-outline' : 'eye-off-outline'} size={24} color={INK} />
            </Pressable>
          )}
        </View>
      </View>
      {error ? (
        <Text style={styles.error} accessibilityRole="alert">
          {error}
        </Text>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  );
});

const c = theme.colors;
const INK = c.feutre;
const OK = '#2F5F5C';
const ERROR = '#9B2C22';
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
  withIcon: { paddingRight: 48 },
  withTwoIcons: { paddingRight: 80 },
  inputError: { borderColor: ERROR },
  inputOk: { borderColor: OK },
  icons: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
  },
  check: { marginRight: 10 },
  eye: {
    minHeight: theme.touche.zoneMin,
    minWidth: theme.touche.zoneMin,
    alignItems: 'center',
    justifyContent: 'center',
  },
  error: { fontFamily: theme.fonts.texteFort, fontSize: 14, color: ERROR },
  hint: { fontFamily: theme.fonts.texte, fontSize: 14, lineHeight: 19, color: '#4A443C' },
});
