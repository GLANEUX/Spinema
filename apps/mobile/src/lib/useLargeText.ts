import { useWindowDimensions } from 'react-native';

/**
 * Text made much larger in the phone's settings, or already large on a narrow screen: what sits
 * side by side goes one under the other.
 */
export function useLargeText() {
  const { width, fontScale } = useWindowDimensions();
  return fontScale > 1.3 || width / fontScale < 275;
}
