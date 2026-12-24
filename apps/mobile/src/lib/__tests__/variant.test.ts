import { versionLabel } from '../variant';

describe('version shown to people', () => {
  it.each([
    ['0.2.0', 'V0.2'],
    ['1.0.0', 'V1'],
    ['10.0.0', 'V10'],
    ['0.10.0', 'V0.10'],
    ['2.15.0', 'V2.15'],
    ['1.2.53', 'V1.2.53'],
    ['1.0.3', 'V1.0.3'],
  ])('reads %s as %s', (version, label) => {
    expect(versionLabel(version)).toBe(label);
  });
});
