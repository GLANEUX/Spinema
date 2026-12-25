import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { theme } from '@spinema/shared';
import { Icon } from './Icon';

/** The search field: a strip of paper in a black plastic frame. */
export function SearchField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <View style={styles.frame}>
      <View style={styles.paper}>
        <Icon name="rechercher" size={25} color={theme.colors.feutre} />
        <TextInput
          value={value}
          onChangeText={onChange}
          placeholder="Un titre de film"
          placeholderTextColor="#4A443C"
          accessibilityLabel="Titre du film à chercher"
          returnKeyType="search"
          autoCorrect={false}
          maxLength={100}
          selectionColor={theme.colors.rouge}
          style={styles.input}
        />
        {value ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Effacer"
            onPress={() => onChange('')}
            style={styles.clear}
          >
            <Icon name="fermer" size={24} color={theme.colors.feutre} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    padding: 6,
    borderRadius: 11,
    backgroundColor: '#2A2A2E',
    backgroundImage: 'linear-gradient(#3c3c41, #1d1d20)',
    boxShadow:
      '0 6px 9px rgba(0, 0, 0, 0.55), inset 0 2px 1px rgba(255, 255, 255, 0.3), inset 0 -2px 3px rgba(0, 0, 0, 0.6)',
  },
  paper: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingLeft: 13,
    paddingRight: 3,
    borderRadius: 6,
    backgroundColor: theme.colors.etiquette,
    backgroundImage: `linear-gradient(#e9dcb6, ${theme.colors.etiquette} 40%)`,
    boxShadow: 'inset 0 3px 5px rgba(70, 45, 10, 0.45)',
  },
  input: {
    flex: 1,
    alignSelf: 'stretch',
    paddingVertical: 6,
    fontFamily: theme.fonts.texteFort,
    fontSize: 18,
    color: theme.colors.feutre,
  },
  clear: {
    width: theme.touche.zoneMin,
    height: theme.touche.zoneMin,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
