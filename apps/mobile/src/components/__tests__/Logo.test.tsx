import { render, screen } from '@testing-library/react-native';
import { Logo } from '../Logo';

describe('Logo', () => {
  it('shows the wordmark, without being a page heading', async () => {
    await render(<Logo />);
    expect(screen.getByLabelText('Spinema')).toBeTruthy();
    expect(screen.queryByRole('header')).toBeNull();
    expect(screen.getByText('SPINEMA')).toBeTruthy();
  });
});
