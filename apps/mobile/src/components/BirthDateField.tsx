import { useRef } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputInstance } from 'react-native';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { theme } from '@spinema/shared';
import { Icon } from './Icon';
import { WallLine, wallField } from './Field';
import { fromDate, parseBirthInput, toIsoDate, type BirthDate } from '../lib/accountRules';
import { Text } from './Text';

type Part = keyof BirthDate;
const ORDER: Part[] = ['day', 'month', 'year'];
const SIZE: Record<Part, number> = { day: 2, month: 2, year: 4 };
const PLACEHOLDER: Record<Part, string> = { day: 'JJ', month: 'MM', year: 'AAAA' };
const NAME: Record<Part, string> = { day: 'Jour', month: 'Mois', year: 'Année' };

/**
 * Birth date, on the wall, in three boxes that behave like one field: typing "05032002" fills
 * them all (the cursor jumps to the next box), deleting in an empty box goes back, a pasted date
 * fills all three, and the calendar key opens Android's date picker.
 */
export function BirthDateField({
  value,
  onChange,
  onDone,
  error,
  ok = false,
  hint,
}: {
  value: BirthDate;
  onChange: (value: BirthDate) => void;
  /** The person has left the date (last box, or a date picked in the calendar). */
  onDone: () => void;
  error?: string;
  ok?: boolean;
  hint?: string;
}) {
  const refs = {
    day: useRef<TextInputInstance>(null),
    month: useRef<TextInputInstance>(null),
    year: useRef<TextInputInstance>(null),
  };
  const focus = (part: Part | undefined) => part && refs[part].current?.focus();
  const next = (part: Part) => ORDER[ORDER.indexOf(part) + 1];
  const previous = (part: Part) => ORDER[ORDER.indexOf(part) - 1];

  function type(part: Part, text: string) {
    const whole = parseBirthInput(text);
    if (whole) {
      onChange(whole);
      refs.year.current?.blur();
      onDone();
      return;
    }
    // Digits beyond a box's size flow into the next boxes (fast typing, "05032002").
    const filled = { ...value };
    let rest = text.replace(/\D/g, '');
    let current: Part | undefined = part;
    let last: Part = part;
    while (current) {
      let digits = rest.slice(0, SIZE[current]);
      rest = rest.slice(SIZE[current]);
      // A day starting with 4-9 or a month starting with 2-9 can only be one digit: move on.
      if (
        (current === 'day' && /^[4-9]$/.test(digits)) ||
        (current === 'month' && /^[2-9]$/.test(digits))
      ) {
        digits = `0${digits}`;
      }
      filled[current] = digits;
      last = current;
      if (!rest) break;
      current = next(current);
    }
    onChange(filled);
    if (filled[last].length === SIZE[last]) {
      if (last === 'year') onDone();
      else focus(next(last));
    } else if (last !== part) {
      focus(last);
    }
  }

  function openCalendar() {
    const iso = toIsoDate(value);
    DateTimePickerAndroid.open({
      value: iso ? new Date(`${iso}T12:00:00`) : new Date(2005, 0, 1),
      mode: 'date',
      maximumDate: new Date(),
      onChange: (event, date) => {
        if (event.type === 'set' && date) {
          onChange(fromDate(date));
          onDone();
        }
      },
    });
  }

  const right = ok && !error;
  return (
    <View style={styles.field}>
      {/* TalkBack reads it with each of the three boxes. */}
      <Text style={wallField.label} importantForAccessibility="no">
        Ta date de naissance
      </Text>
      <View style={styles.row}>
        {ORDER.map((part) => (
          <TextInput
            key={part}
            ref={refs[part]}
            accessibilityLabel={`Ta date de naissance, ${NAME[part].toLowerCase()}`}
            accessibilityHint={error}
            value={value[part]}
            onChangeText={(text) => type(part, text)}
            onKeyPress={({ nativeEvent }) => {
              if (nativeEvent.key === 'Backspace' && value[part] === '') focus(previous(part));
            }}
            onBlur={part === 'year' ? onDone : undefined}
            keyboardType="number-pad"
            returnKeyType={part === 'year' ? 'done' : 'next'}
            placeholder={PLACEHOLDER[part]}
            placeholderTextColor="#6B6358"
            selectTextOnFocus
            style={[
              wallField.input,
              styles.input,
              part === 'year' ? styles.year : styles.part,
              error ? wallField.error : null,
              right && wallField.ok,
            ]}
          />
        ))}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Choisir dans le calendrier"
          onPress={openCalendar}
          style={styles.calendar}
        >
          <Icon name="sortie" color={theme.colors.feutre} />
        </Pressable>
      </View>
      <WallLine error={error} hint={hint} ok={right} />
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: {
    paddingHorizontal: 4,
    textAlign: 'center',
    fontFamily: theme.fonts.texte,
    color: theme.colors.feutre,
  },
  part: { flex: 1 },
  year: { flex: 1.6 },
  calendar: {
    width: 58,
    height: 58,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 7,
    borderBottomWidth: 4,
    borderBottomColor: theme.colors.moutardeOmbre,
    backgroundColor: theme.colors.moutarde,
  },
});
