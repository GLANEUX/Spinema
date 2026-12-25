import { Linking } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { HelpKey } from '../../components/HelpKey';
import { ICONS } from '../../components/icons';
import { startTour } from '../../lib/guide';
import { HELP, QUESTIONS, type HelpTopic } from '../../lib/help';
import Help from '../../app/aide';

jest.mock('expo-router', () => ({
  router: {
    push: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    dismissTo: jest.fn(),
    canGoBack: jest.fn(() => true),
  },
}));
jest.mock('../../lib/guide', () => ({ startTour: jest.fn() }));

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

beforeEach(() => jest.clearAllMocks());

describe('Bobine, en haut d’une page', () => {
  it.each(Object.keys(HELP) as HelpTopic[])('explains « %s »', async (topic) => {
    await render(<HelpKey topic={topic} />);
    const { title, lines } = HELP[topic];
    expect(screen.queryByText(title)).toBeNull();
    await press('Aide de Bobine');
    expect(screen.getByRole('header', { name: title })).toBeTruthy();
    for (const [icon, text] of lines) {
      expect(screen.getByText(text)).toBeTruthy();
      expect(ICONS[icon]).toBeTruthy();
    }
    await press('J’ai compris');
    expect(screen.queryByText(title)).toBeNull();
  });

  it('leads to every question', async () => {
    await render(<HelpKey topic="moi" />);
    await press('Aide de Bobine');
    await press('Autre question');
    expect(router.push).toHaveBeenCalledWith('/aide');
    expect(screen.queryByText(HELP.moi.title)).toBeNull();
  });
});

describe('Toutes les questions', () => {
  it('opens one answer at a time', async () => {
    await render(<Help />);
    const [first, second] = QUESTIONS as unknown as [[string, string], [string, string]];
    expect(screen.getByText(first[1])).toBeTruthy();
    await press(second[0]);
    expect(screen.queryByText(first[1])).toBeNull();
    expect(screen.getByText(second[1])).toBeTruthy();
    expect(screen.getByRole('button', { name: second[0] }).props.accessibilityState).toMatchObject({
      expanded: true,
    });
    await press(second[0]);
    expect(screen.queryByText(second[1])).toBeNull();
  });

  it('starts the tour from the tabs, and closes', async () => {
    await render(<Help />);
    await press('Voir la visite');
    expect(router.dismissTo).toHaveBeenCalledWith('/a-voir');
    expect(startTour).toHaveBeenCalled();
    await press('Fermer l’aide');
    expect(router.back).toHaveBeenCalled();
    (router.canGoBack as jest.Mock).mockReturnValueOnce(false);
    await press('Fermer l’aide');
    expect(router.replace).toHaveBeenCalledWith('/');
  });

  it('writes an e-mail, or says where when the phone cannot', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValueOnce(undefined);
    await render(<Help />);
    await press('Écrire un e-mail');
    expect(open).toHaveBeenCalledWith('mailto:contact@spinema.fr');
    expect(screen.queryByText(/n’a pas d’app d’e-mails/)).toBeNull();
    open.mockRejectedValueOnce(new Error('rien pour ouvrir'));
    await press('Écrire un e-mail');
    expect(await screen.findByText(/Écris à contact@spinema\.fr/)).toBeTruthy();
    open.mockRestore();
  });
});
