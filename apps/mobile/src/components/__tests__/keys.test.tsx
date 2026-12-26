import { StyleSheet } from 'react-native';
import { render, screen } from '@testing-library/react-native';
import { RemoteTop, RoundKey } from '../RemoteShell';
import { GoldKey, goldRoom, Rocker, RubberKey } from '../Rubber';

const window = jest.spyOn(jest.requireActual('react-native'), 'useWindowDimensions');
/** A phone of this width, with this size of text. */
const phone = (width: number, fontScale = 1) =>
  window.mockReturnValue({ width, height: 780, scale: 3, fontScale });
const styleOf = (element: { props: { style?: unknown } }) =>
  StyleSheet.flatten(element.props.style as never) as Record<string, number | string>;
const nothing = () => {};

afterAll(() => window.mockRestore());

describe('words on the keys', () => {
  const key = () => styleOf(screen.getByRole('checkbox'));

  it('have the room of the longest, which grows with the text', async () => {
    phone(360);
    const { rerender } = await render(
      <RubberKey kind="checkbox" label="Documentaire" perRow={2} onPress={nothing} />,
    );
    // Half of the 262 of a remote: the genres stay two by two.
    expect(key().minWidth).toBeLessThan(126);
    phone(360, 1.3);
    await rerender(<RubberKey kind="checkbox" label="Documentaire" perRow={2} onPress={nothing} />);
    expect(key().minWidth).toBeGreaterThan(136);
  });

  it('stop growing before they are wider than the remote', async () => {
    phone(320, 2);
    await render(<RubberKey kind="checkbox" label="Documentaire" perRow={2} onPress={nothing} />);
    expect(key().minWidth).toBeLessThan(228);
    expect(screen.getByText('Documentaire').props.maxFontSizeMultiplier).toBe(1.5);
    await render(
      <Rocker
        label="Ordre"
        sides={['Récents d’abord', 'Anciens d’abord']}
        second={false}
        onChange={nothing}
      />,
    );
    expect(screen.getByText('Récents d’abord').props.maxFontSizeMultiplier).toBe(1.5);
  });

  it('leave the golden key beside « Réglages » on a narrow phone', async () => {
    const gold = { label: 'Piocher', icon: 'piocher', onPress: nothing } as const;
    // 320 wide: the inside of the machine is 266, « Réglages » 104 and the gap 14.
    expect(goldRoom(gold, 1)).toBeLessThanOrEqual(148);
    const search = { ...gold, label: 'Rechercher des films', smaller: true };
    expect(goldRoom(search, 1)).toBeLessThanOrEqual(188);
    expect(goldRoom(search, 1.3)).toBeGreaterThan(188);
    await render(<GoldKey {...search} />);
    expect(styleOf(screen.getByText('Rechercher des films')).fontSize).toBe(20);
  });
});

describe('the green screen of a remote', () => {
  const top = () => (
    <RemoteTop
      big="Tendances"
      small="Sans filtre"
      left={<RoundKey label="Tout enlever" icon="arret" red onPress={nothing} />}
      right={<RoundKey label="Fermer" icon="fermer" onPress={nothing} />}
    />
  );
  const size = () => styleOf(screen.getByText('Tendances')).fontSize as number;

  it('writes a long word smaller rather than in two', async () => {
    phone(412);
    const { rerender } = await render(top());
    expect(size()).toBe(18);
    // Nine letters, each 0.6 of the size, in the 65 left between the round keys.
    phone(320);
    await rerender(top());
    expect(size() * 0.6 * 9).toBeLessThanOrEqual(65);
    expect(size()).toBeGreaterThan(10);
  });

  it('has the whole width with large text', async () => {
    phone(360, 1.5);
    await render(top());
    expect(size()).toBe(18);
  });
});
