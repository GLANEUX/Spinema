import { render, screen } from '@testing-library/react-native';
import { Bobine, type Mood } from '../Bobine';
import { Icon } from '../Icon';
import { ICONS, type IconName } from '../icons';

describe('icons', () => {
  it('draws every icon of the bank, each with its own drawing', async () => {
    const names = Object.keys(ICONS) as IconName[];
    expect(new Set(Object.values(ICONS)).size).toBe(names.length);
    await render(
      <>
        {names.map((name) => (
          <Icon key={name} name={name} />
        ))}
      </>,
    );
    for (const name of names)
      expect(screen.getByTestId(`icon-${name}`, { includeHiddenElements: true })).toBeTruthy();
  });
});

describe('Bobine', () => {
  it.each<Mood>(['salut', 'content', 'pointe', 'cherche', 'dort', 'tourne'])(
    'is drawn %s, and left out for TalkBack',
    async (mood) => {
      await render(<Bobine mood={mood} />);
      expect(screen.queryByTestId(`bobine-${mood}`)).toBeNull();
      expect(screen.getByTestId(`bobine-${mood}`, { includeHiddenElements: true })).toBeTruthy();
    },
  );
});
