import Svg, { Path, Rect } from 'react-native-svg';
import { theme } from '@spinema/shared';
import { ICONS, type IconName } from './icons';

const c = theme.colors;
/** Spinema's four stripes, on the screen of the « Piocher » TV only: the other icons are plain. */
const STRIPES = [c.rouge, c.orange, c.moutarde, c.bleuVert];
const STRIPE_HEIGHT = 1.875;

/**
 * An icon of the bank. It only decorates: the key, tab or link that holds it carries the words,
 * for the eye and for TalkBack.
 */
export function Icon({
  name,
  size = 24,
  color = c.etiquette,
}: {
  name: IconName;
  size?: number;
  color?: string;
}) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      importantForAccessibility="no-hide-descendants"
      testID={`icon-${name}`}
    >
      {name === 'piocher'
        ? STRIPES.map((stripe, i) => (
            <Rect
              key={stripe}
              x={2.8}
              y={9.5 + i * STRIPE_HEIGHT}
              width={18.4}
              height={STRIPE_HEIGHT}
              fill={stripe}
            />
          ))
        : null}
      <Path
        d={ICONS[name]}
        fill="none"
        stroke={color}
        strokeWidth={2.3}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
