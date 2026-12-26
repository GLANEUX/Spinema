import { AccessibilityInfo } from 'react-native';
import { act, render } from '@testing-library/react-native';
import { TabScreen } from '../TabScreen';

const read = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation();
const back = { label: 'Moi', onPress: () => {} };
const wait = () => act(() => jest.advanceTimersByTime(500));

beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  jest.useRealTimers();
  read.mockClear();
});

describe('the name of a page, for TalkBack', () => {
  it('is read when the page opens, not each time it changes', async () => {
    const { rerender } = await render(
      <TabScreen title="Tendances" sign back={back}>
        {null}
      </TabScreen>,
    );
    await wait();
    expect(read).toHaveBeenCalledTimes(1);
    await rerender(
      <TabScreen title="Populaires" sign back={back}>
        {null}
      </TabScreen>,
    );
    await wait();
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('is left to the tab bar on a tab, even when a way back appears', async () => {
    const { rerender } = await render(<TabScreen title="On pioche où ?">{null}</TabScreen>);
    // The machine says itself which film came out.
    await rerender(
      <TabScreen title="La machine a sorti…" back={back}>
        {null}
      </TabScreen>,
    );
    await wait();
    expect(read).not.toHaveBeenCalled();
  });
});
