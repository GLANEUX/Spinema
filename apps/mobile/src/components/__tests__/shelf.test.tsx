import { AccessibilityInfo, Animated, PixelRatio } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { GlideBlock, GlideLine } from '../Glide';
import { LyingBox } from '../LyingBox';
import { MiniPoster, Poster, PosterArt } from '../Poster';
import { Ticket } from '../Ticket';

const film = {
  tmdbId: 8,
  title: 'Le Fabuleux Destin d’Amélie Poulain',
  originalTitle: 'Amélie',
  year: 2001,
  posterPath: null,
  certification: 'TP' as const,
};
const layout = (width: number, height = 0) => ({ nativeEvent: { layout: { width, height } } });

describe('titles too long', () => {
  const loop = jest.spyOn(Animated, 'loop');
  beforeEach(() => loop.mockClear());

  it('slide on one line, only when they do not fit and the page is shown', async () => {
    const view = await render(
      <GlideLine style={{}} moving>
        {film.title}
      </GlideLine>,
    );
    await fireEvent(screen.getByTestId('glide-window'), 'layout', layout(200));
    await fireEvent(screen.getByTestId('glide-text'), 'layout', layout(180));
    expect(loop).not.toHaveBeenCalled();
    await fireEvent(screen.getByTestId('glide-text'), 'layout', layout(320));
    expect(loop).toHaveBeenCalledTimes(1);
    await view.rerender(
      <GlideLine style={{}} moving={false}>
        {film.title}
      </GlideLine>,
    );
    expect(loop).toHaveBeenCalledTimes(1);
  });

  it('slide up on a poster without a picture', async () => {
    await render(
      <GlideBlock style={{}} moving maxHeight={80}>
        {film.title}
      </GlideBlock>,
    );
    await fireEvent(screen.getByTestId('glide-text'), 'layout', layout(90, 64));
    expect(loop).not.toHaveBeenCalled();
    await fireEvent(screen.getByTestId('glide-text'), 'layout', layout(90, 128));
    expect(loop).toHaveBeenCalledTimes(1);
  });

  it('are cut short instead with the phone’s animations turned off', async () => {
    await render(<LyingBox film={film} still moving={false} onOpen={jest.fn()} />);
    expect(screen.getByText(film.title).props.numberOfLines).toBe(2);
    await render(<Poster film={film} width={100} still onOpen={jest.fn()} />);
    expect(screen.getByText(film.title).props.numberOfLines).toBe(5);
    expect(screen.queryByTestId('glide-text')).toBeNull();
  });
});

describe('posters', () => {
  it('fall back on a label with the title when the picture does not come', async () => {
    jest.spyOn(PixelRatio, 'getFontScale').mockReturnValue(2);
    await render(<PosterArt film={{ ...film, posterPath: '/p.jpg' }} />);
    expect(screen.queryByText(film.title)).toBeNull();
    const picture = screen.root!;
    expect(picture.props.source.uri).toBe('https://image.tmdb.org/t/p/w342/p.jpg');
    await fireEvent(picture, 'error');
    expect(screen.getByText(film.title)).toBeTruthy();
  });

  it('have a small version, with or without a picture', async () => {
    await render(<MiniPoster film={{ tmdbId: 8, posterPath: '/p.jpg' }} />);
    await render(<MiniPoster film={{ tmdbId: 8, posterPath: null }} width={32} />);
    expect(screen.root).toBeTruthy();
  });

  it('open their film, and say what they are sorted by', async () => {
    const open = jest.fn();
    const tag = { text: '7,9', icon: 'note' as const, spoken: 'noté 7,9 sur 10' };
    await render(<Poster film={film} width={100} tag={tag} onOpen={open} />);
    await fireEvent.press(
      screen.getByRole('button', { name: `${film.title}, noté 7,9 sur 10, Tous publics` }),
    );
    expect(open).toHaveBeenCalledWith(8);
  });
});

describe('the ticket', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());
  const message = { id: 1, icon: 'vu' as const, text: 'Rangé dans tes films déjà vus' };

  it('stays as long as the phone recommends, then leaves', async () => {
    jest.spyOn(AccessibilityInfo, 'getRecommendedTimeoutMillis').mockResolvedValueOnce(20_000);
    const gone = jest.fn();
    await render(<Ticket message={message} onGone={gone} />);
    await fireEvent(screen.getByTestId('ticket'), 'layout', layout(340, 80));
    expect(screen.queryByRole('button', { name: 'Annuler' })).toBeNull();
    await act(() => jest.advanceTimersByTimeAsync(19_000));
    expect(gone).not.toHaveBeenCalled();
    await act(() => jest.advanceTimersByTimeAsync(1_500));
    expect(gone).toHaveBeenCalledTimes(1);
  });

  it('starts again for the next message, and lets one undo', async () => {
    jest
      .spyOn(AccessibilityInfo, 'getRecommendedTimeoutMillis')
      .mockRejectedValueOnce(new Error('unknown'))
      .mockResolvedValueOnce(6_000);
    const gone = jest.fn();
    const undo = jest.fn();
    const view = await render(<Ticket message={message} onGone={gone} />);
    await act(() => jest.advanceTimersByTimeAsync(5_000));
    await view.rerender(<Ticket message={{ ...message, id: 2, undo }} onGone={gone} />);
    await act(() => jest.advanceTimersByTimeAsync(5_000));
    expect(gone).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Annuler' }));
    expect(undo).toHaveBeenCalledTimes(1);
  });
});
