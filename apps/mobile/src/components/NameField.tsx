import { forwardRef } from 'react';
import { StyleSheet, TextInput, View, type TextInputInstance } from 'react-native';
import { theme } from '@spinema/shared';
import { useComfort } from '../lib/comfort';
import { COLLECTION_NAME_MAX } from '../lib/films';
import { inPrint, Text } from './Text';

/** The name of a box, written on its label. */
export const NameField = forwardRef<
  TextInputInstance,
  {
    value: string;
    onChange: (name: string) => void;
    onSubmit: () => void;
    autoFocus?: boolean;
  }
>(function NameField({ value, onChange, onSubmit, autoFocus }, ref) {
  const plain = useComfort('plain');
  return (
    <View style={styles.field}>
      <Text style={styles.label}>Son nom</Text>
      <TextInput
        ref={ref}
        accessibilityLabel="Son nom"
        accessibilityHint={`${COLLECTION_NAME_MAX} caractères au plus`}
        value={value}
        onChangeText={onChange}
        onSubmitEditing={onSubmit}
        autoFocus={autoFocus}
        maxLength={COLLECTION_NAME_MAX}
        autoCapitalize="sentences"
        autoCorrect={false}
        autoComplete="off"
        returnKeyType="done"
        style={plain ? inPrint(styles.input) : styles.input}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  field: { gap: 7 },
  label: { fontFamily: theme.fonts.texteFort, fontSize: 16, color: theme.colors.feutre },
  input: {
    minHeight: 58,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 3,
    borderColor: theme.colors.feutre,
    backgroundColor: theme.colors.papier,
    fontFamily: theme.fonts.imprime,
    fontSize: 21,
    color: theme.colors.feutre,
  },
});
